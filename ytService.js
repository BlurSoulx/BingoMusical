import { Router } from 'express';
import { limpiarTitulo, limpiarArtista } from './src/utils/limpiarTitulo.js';
import { ytFailureMessage } from './src/utils/ytFailure.js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * ytService.js — Fase 2: playlist de YouTube -> mp3 locales con prefetch y caché.
 *
 * Endpoints (montados en /api/yt desde server.js):
 *   GET    /playlist?url=<yt playlist url>  -> { videos: [{id,title,artist,duration}] }
 *   POST   /prepare   { ids: string[], priority?: number } -> 202 al instante
 *   GET    /status?ids=a,b,c                -> { ready, pending, failed }
 *   GET    /audio/:id                      -> bytes de audio (mp3/m4a/webm...)
 *   DELETE /audio/:id                      -> borra la caché de una canción
 *   GET    /cache                          -> { count, sizeBytes }
 *
 * Diseño:
 *   - Cola con prioridad: las primeras `priority` (default 5) ids de cada prepare
 *     se descargan antes que el resto (prefetch para arrancar el juego rápido).
 *   - Pool de MAX_CONCURRENT (4) descargas en paralelo; una fallo no traba la cola.
 *   - Caché permanente: si ya existe <id>.mp3 (u otro audio válido) -> skip total.
 *   - Descarga a <id>.<ext>.part (yt-dlp) y mp3 final por rename atómico:
 *     los incompletos nunca se sirven ni se cuentan como listos.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CACHE_DIR = path.resolve(__dirname, process.env.YT_CACHE_DIR || 'audio-cache');
const MAX_CONCURRENT = clampInt(process.env.YT_MAX_CONCURRENT, 1, 8, 4);
const PLAYLIST_TIMEOUT_MS = 30_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;
const FFMPEG_TIMEOUT_MS = 60_000;
const PRIORITY_DEFAULT = 5;

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{6,24}$/;
// Orden = prioridad al elegir qué archivo servir (mp3 primero).
const AUDIO_EXTS = ['.mp3', '.m4a', '.opus', '.webm', '.ogg', '.aac', '.wav'];
const CONTENT_TYPES = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.opus': 'audio/ogg',
  '.webm': 'audio/webm',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
};

function clampInt(raw, min, max, fallback) {
  const n = parseInt(raw, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function ensureCacheDir() {
  try {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  } catch (err) {
    console.error('[yt] No se pudo crear la caché:', err.message);
  }
}

ensureCacheDir();

/* ------------------------------------------------------------------ */
/* Binarios (yt-dlp / ffmpeg)                                          */
/* ------------------------------------------------------------------ */

function candidateDirs() {
  const dirs = [path.join(__dirname, 'bin')];

  const local = process.env.LOCALAPPDATA;
  if (local) {
    dirs.push(path.join(local, 'Microsoft', 'WinGet', 'Links'));
    dirs.push(path.join(local, 'Microsoft', 'WindowsApps'));
  }

  return dirs;
}

const binCache = new Map();

function resolveBin(name, envVar) {
  const override = process.env[envVar];
  if (override) return override;
  const cached = binCache.get(name);
  if (cached) return cached;
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const found = candidateDirs()
    .map((dir) => path.join(dir, exe))
    .find((p) => {
      try {
        return fs.existsSync(p);
      } catch {
        return false;
      }
    });
  // Si no está en carpetas conocidas, dejamos el nombre simple: usa el PATH.
  const resolved = found || name;
  binCache.set(name, resolved);
  return resolved;
}

function friendlyBinError(cmd, error, fallback = '') {
  if (/ENOENT/i.test(error || '')) {
    if (process.platform === 'win32') {
      return `${cmd} no encontrado. Instálalo con: winget install ${cmd === 'yt-dlp' ? 'yt-dlp.yt-dlp' : 'Gyan.FFmpeg'}`;
    }

    return `${cmd} no encontrado en Linux. Comprueba su instalación y que esté disponible en el PATH o en la carpeta bin del proyecto.`;
  }

  return ytFailureMessage(cmd, fallback || error);
}

/* ------------------------------------------------------------------ */
/* Ejecución de procesos con timeout y kill                            */
/* ------------------------------------------------------------------ */

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    try {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
    } catch {
      /* best-effort */
    }
  }
  try {
    child.kill('SIGKILL');
  } catch {
    /* ya murió */
  }
}

function run(cmd, args, { timeoutMs = 60_000, maxCapture = 4_000_000 } = {}) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      resolve({ ok: false, code: null, timedOut: false, error: err.message, stdout: '', stderr: '' });
      return;
    }

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;
    const clip = (s) => (s.length > maxCapture ? s.slice(s.length - maxCapture) : s);

    child.stdout.on('data', (d) => {
      stdout = clip(stdout + d);
    });
    child.stderr.on('data', (d) => {
      stderr = clip(stderr + d);
    });

    const timer = setTimeout(() => {
      timedOut = true;
      killTree(child);
    }, timeoutMs);

    const finish = (extra) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        ok: !timedOut && extra.code === 0,
        timedOut,
        stdout,
        stderr,
        ...extra,
        error: extra.error ?? null,
      });
    };

    child.on('error', (err) => finish({ code: null, error: err.message }));
    child.on('close', (code, signal) =>
      finish({
        code,
        signal,
        error: timedOut ? `timeout de ${timeoutMs}ms` : code === 0 ? null : `exit code ${code}`,
      })
    );
  });
}

/* ------------------------------------------------------------------ */
/* Archivos en caché                                                   */
/* ------------------------------------------------------------------ */

function fileSize(p) {
  try {
    const st = fs.statSync(p);
    return st.isFile() && st.size > 0 ? st.size : 0;
  } catch {
    return 0;
  }
}

/** Devuelve la ruta del audio listo para servir de <id>, o null. */
function resolveCached(id) {
  let entries;
  try {
    entries = fs.readdirSync(CACHE_DIR);
  } catch {
    return null;
  }
  const matches = [];
  for (const file of entries) {
    if (!file.startsWith(`${id}.`)) continue;
    const ext = path.extname(file).toLowerCase();
    if (!AUDIO_EXTS.includes(ext)) continue; // ignora .part / .ytdl / .mp3.part
    const full = path.join(CACHE_DIR, file);
    if (fileSize(full) > 0) matches.push({ full, ext });
  }
  if (matches.length === 0) return null;
  matches.sort((a, b) => AUDIO_EXTS.indexOf(a.ext) - AUDIO_EXTS.indexOf(b.ext));
  return matches[0];
}

/** Borra restos de descargas interrumpidas (.part / .ytdl). */
function cleanupStalePartials() {
  let entries;
  try {
    entries = fs.readdirSync(CACHE_DIR);
  } catch {
    return;
  }
  let removed = 0;
  for (const file of entries) {
    if (file.endsWith('.part') || file.endsWith('.ytdl')) {
      try {
        fs.unlinkSync(path.join(CACHE_DIR, file));
        removed++;
      } catch {
        /* best-effort */
      }
    }
  }
  if (removed > 0) console.log(`[yt] ${removed} archivo(s) parcial(es) borrados de ${CACHE_DIR}`);
}

cleanupStalePartials();

/* ------------------------------------------------------------------ */
/* Playlist                                                            */
/* ------------------------------------------------------------------ */

const ALLOWED_HOSTS = new Set(['youtube.com', 'youtu.be', 'youtube-nocookie.com']);

function normalizeHost(hostname) {
  let h = String(hostname || '').toLowerCase();
  if (h.startsWith('www.')) h = h.slice(4);
  if (h.startsWith('m.')) h = h.slice(2);
  if (h.startsWith('music.')) h = h.slice(6);
  return h;
}

function assertPlaylistUrl(raw) {
  if (typeof raw !== 'string' || !raw.trim()) throw httpError(400, 'Falta el parámetro "url"');
  let parsed;
  try {
    parsed = new URL(raw.trim());
  } catch {
    throw httpError(400, 'URL inválida');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw httpError(400, 'Solo se permiten URLs http(s)');
  }
  const host = normalizeHost(parsed.hostname);
  if (!ALLOWED_HOSTS.has(host)) throw httpError(400, 'Solo se permiten URLs de YouTube (youtube.com, music.youtube.com, youtu.be)');
  if (!parsed.searchParams.get('list')) {
    throw httpError(400, 'La URL debe contener un parámetro "list" (playlist de YouTube)');
  }
  return parsed.toString();
}

function bestEffortMeta(entry) {
  const fullTitle = String(entry.title || '').trim();
  let artist = '';
  let title = fullTitle;
  const idx = fullTitle.indexOf(' - ');
  if (idx > 0) {
    artist = fullTitle.slice(0, idx).trim();
    title = fullTitle.slice(idx + 3).trim();
  } else {
    artist = String(entry.uploader || entry.channel || entry.artist || '').trim();
  }
  if (!title) title = fullTitle;
  const duration = Number(entry.duration);
  return {
    id: String(entry.id),
    /* Ruido de YouTube ("[Lyrics]", "(Video Oficial)"...) fuera;
       feat./ft. y versiones se conservan. */
    title: limpiarTitulo(title),
    artist: limpiarArtista(artist),
    duration: Number.isFinite(duration) && duration > 0 ? Math.round(duration) : 0,
  };
}

export async function fetchPlaylist(rawUrl) {
  const url = assertPlaylistUrl(rawUrl);
  const bin = resolveBin('yt-dlp', 'YT_DLP_BIN');
  const res = await run(
    bin,
    ['--flat-playlist', '--yes-playlist', '-J', '--no-warnings', '--ignore-errors', url],
    { timeoutMs: PLAYLIST_TIMEOUT_MS, maxCapture: 50_000_000 }
  );
  if (!res.ok) {
    const tail = (res.stderr || res.stdout || '').trim().split('\n').slice(-3).join(' | ');
    throw httpError(
      502,
      res.timedOut ? 'yt-dlp tardó más de 30s' : friendlyBinError('yt-dlp', res.error, tail)
    );
  }
  let data;
  try {
    data = JSON.parse(res.stdout);
  } catch {
    throw httpError(502, 'yt-dlp devolvió JSON inválido (¿bloqueo de YouTube?)');
  }

  let entries = Array.isArray(data?.entries) ? data.entries : [];
  // Caso defensivo: devolvió un solo video en vez de la playlist.
  if (entries.length === 0 && data?.id && data?.title && data?._type !== 'playlist') {
    entries = [data];
  }
  const videos = entries
    .filter((e) => e && e.id && VIDEO_ID_RE.test(String(e.id)))
    .map(bestEffortMeta);

  if (videos.length === 0) {
    throw httpError(404, 'La playlist está vacía o no se pudieron leer sus videos');
  }
  // Título de la playlist (lo usa el historial en el cliente).
  const title = String(data?.title || '').trim();
  return { title, videos };
}

/* ------------------------------------------------------------------ */
/* Cola de descarga                                                    */
/* ------------------------------------------------------------------ */

const jobs = new Map(); // id -> { status: 'queued'|'downloading'|'ready'|'failed', error }
const queuePriority = [];
const queueNormal = [];
let active = 0;
let seq = 0;

function downloadOne(id) {
  const cached = resolveCached(id);
  if (cached) return Promise.resolve(); // caché permanente: 0 segundos

  const bin = resolveBin('yt-dlp', 'YT_DLP_BIN');
  const outTemplate = path.join(CACHE_DIR, `${id}.%(ext)s`);
  const videoUrl = `https://www.youtube.com/watch?v=${id}`;

  return run(
    bin,
    ['-f', 'bestaudio', '-o', outTemplate, '--no-playlist', '--no-warnings', '--retries', '2', videoUrl],
    { timeoutMs: DOWNLOAD_TIMEOUT_MS }
  ).then(async (dl) => {
    let source = resolveCached(id);

    if (!source && !dl.ok) {
      // yt-dlp falló: si ya había un archivo válido de antes, lo usamos.
      const tail = (dl.stderr || dl.stdout || '').trim().split('\n').slice(-2).join(' | ');
      throw new Error(
        dl.timedOut ? 'descarga timeout (120s)' : friendlyBinError('yt-dlp', dl.error, tail)
      );
    }
    if (!source) throw new Error('yt-dlp no produjo ningún archivo de audio');

    // Ya es mp3: nada que convertir.
    if (source.ext === '.mp3') return;

    // Conversión a mp3 (si falla, servimos el m4a/webm original como fallback).
    const ffmpegBin = resolveBin('ffmpeg', 'YT_FFMPEG_BIN');
    const tmpOut = path.join(CACHE_DIR, `${id}.mp3.part`);
    const conv = await run(
      ffmpegBin,
      ['-y', '-hide_banner', '-loglevel', 'error', '-i', source.full, '-vn', '-b:a', '192k', '-f', 'mp3', tmpOut],
      { timeoutMs: FFMPEG_TIMEOUT_MS }
    );
    if (conv.ok && fileSize(tmpOut) > 0) {
      const finalPath = path.join(CACHE_DIR, `${id}.mp3`);
      await fspRename(tmpOut, finalPath); // rename atómico
      // El mp3 ya es definitivo: liberamos el .webm/.m4a original.
      if (source.ext !== '.mp3') {
        try {
          fs.unlinkSync(source.full);
        } catch {
          /* best-effort */
        }
      }
      return;
    }
    // Fallback: el .part de ffmpeg no sirve, lo borramos y dejamos el original.
    try {
      fs.unlinkSync(tmpOut);
    } catch {
      /* ya no existía */
    }
    if (!conv.ok) {
      console.warn(
        `[yt] ffmpeg falló para ${id} (${friendlyBinError('ffmpeg', conv.error)}); se sirve ${source.ext} como fallback`
      );
    }
    // El archivo original sigue ahí => se sirve como fallback (m4a/webm).
    if (!resolveCached(id)) throw new Error('no se pudo generar audio');
  });
}

function fspRename(from, to) {
  return new Promise((resolve, reject) => {
    fs.rename(from, to, (err) => (err ? reject(err) : resolve()));
  });
}

function pump() {
  while (active < MAX_CONCURRENT) {
    const id = queuePriority.shift() ?? queueNormal.shift();
    if (!id) break;
    const job = jobs.get(id);
    if (!job || job.status !== 'queued') continue;
    job.status = 'downloading';
    active++;
    downloadOne(id)
      .then(() => {
        job.status = 'ready';
        job.error = null;
      })
      .catch((err) => {
        job.status = 'failed';
        job.error = String(err?.message || err).slice(0, 300);
        console.error(`[yt] Falló ${id}: ${job.error}`);
      })
      .finally(() => {
        active--;
        pump();
      });
  }
}

/** Encola ids para descargar. Nunca bloquea: responde al instante. */
export function enqueue(ids, priority = PRIORITY_DEFAULT) {
  const priorityCount = clampInt(String(priority), 0, Number.MAX_SAFE_INTEGER, PRIORITY_DEFAULT);
  let queued = 0;
  let skipped = 0;
  let alreadyReady = 0;
  const invalid = [];

  ids.forEach((id, index) => {
    if (!VIDEO_ID_RE.test(id)) {
      invalid.push(id);
      return;
    }
    const existing = jobs.get(id);
    if (existing && (existing.status === 'queued' || existing.status === 'downloading')) {
      skipped++;
      return;
    }
    if (resolveCached(id)) {
      jobs.set(id, { status: 'ready', error: null });
      alreadyReady++;
      return;
    }
    jobs.set(id, { status: 'queued', error: null, seq: ++seq });
    if (index < priorityCount) queuePriority.push(id);
    else queueNormal.push(id);
    queued++;
  });

  pump();
  return { queued, skipped, alreadyReady, invalid, priority: priorityCount };
}

function isBusy(id) {
  const job = jobs.get(id);
  return !!job && (job.status === 'queued' || job.status === 'downloading');
}

/**
 * "Ready" = existe el mp3 final, o (fallback m4a/webm) cuando no queda ningún
 * trabajo en curso. Así el frontend nunca recibe un webm a medio convertir.
 */
function isReady(id) {
  const src = resolveCached(id);
  if (!src) return false;
  if (src.ext === '.mp3') return true;
  return !isBusy(id);
}

export function getStatus(ids) {
  const ready = [];
  const pending = [];
  const failed = [];
  for (const id of ids) {
    if (!VIDEO_ID_RE.test(id)) {
      failed.push({ id, error: 'ID inválido' });
      continue;
    }
    if (isReady(id)) {
      ready.push(id);
      continue;
    }
    const job = jobs.get(id);
    if (job && job.status === 'failed') failed.push({ id, error: job.error || 'error desconocido' });
    else if (!job) failed.push({ id, error: 'La solicitud ya no está disponible. Volvé a intentarlo.' });
    else pending.push(id);
  }
  return { ready, pending, failed };
}

export function getCacheStats() {
  let count = 0;
  let sizeBytes = 0;
  let entries;
  try {
    entries = fs.readdirSync(CACHE_DIR);
  } catch {
    return { count: 0, sizeBytes: 0 };
  }
  for (const file of entries) {
    const ext = path.extname(file).toLowerCase();
    if (!AUDIO_EXTS.includes(ext)) continue;
    const size = fileSize(path.join(CACHE_DIR, file));
    if (size > 0) {
      count++;
      sizeBytes += size;
    }
  }
  return { count, sizeBytes };
}

export function deleteAudio(id) {
  if (!VIDEO_ID_RE.test(id)) throw httpError(400, 'ID inválido');
  let entries;
  try {
    entries = fs.readdirSync(CACHE_DIR);
  } catch {
    entries = [];
  }
  let removed = 0;
  for (const file of entries) {
    if (!file.startsWith(`${id}.`)) continue;
    try {
      fs.unlinkSync(path.join(CACHE_DIR, file));
      removed++;
    } catch {
      /* best-effort */
    }
  }
  jobs.delete(id);
  return removed > 0;
}

/** Estado de las herramientas del sistema, para el log de arranque. */
export async function checkTools() {
  const [ytdlp, ffmpeg] = await Promise.all([
    run(resolveBin('yt-dlp', 'YT_DLP_BIN'), ['--version'], { timeoutMs: 15_000 }),
    run(resolveBin('ffmpeg', 'YT_FFMPEG_BIN'), ['-version'], { timeoutMs: 15_000 }),
  ]);
  const firstLine = (r) => (r.ok ? r.stdout.trim().split('\n')[0].trim() : null);
  return { ytdlp: firstLine(ytdlp), ffmpeg: firstLine(ffmpeg) };
}

/* ------------------------------------------------------------------ */
/* Router Express                                                      */
/* ------------------------------------------------------------------ */

export const ytRouter = Router();

function handle(res, fn) {
  Promise.resolve()
    .then(fn)
    .catch((err) => {
      const status = err.status || 500;
      if (status >= 500) console.error('[yt]', err);
      res.status(status).json({ error: err.message || 'Error interno' });
    });
}

// GET /api/yt/playlist?url=<youtube playlist url>
ytRouter.get('/playlist', (req, res) => {
  handle(res, async () => {
    const { title, videos } = await fetchPlaylist(req.query.url);
    res.json({ title, videos, count: videos.length });
  });
});

// POST /api/yt/prepare  { ids: string[], priority?: number } -> 202
ytRouter.post('/prepare', (req, res) => {
  handle(res, () => {
    const body = req.body || {};
    if (!Array.isArray(body.ids)) throw httpError(400, 'El body debe tener "ids": string[]');
    const ids = body.ids.map((x) => String(x)).filter((x) => x.length > 0);
    if (ids.length === 0) throw httpError(400, '"ids" está vacío');
    const priority = body.priority === undefined ? PRIORITY_DEFAULT : body.priority;
    const result = enqueue(ids, priority);
    res.status(202).json({ ok: true, ...result });
  });
});

// GET /api/yt/status?ids=a,b,c
ytRouter.get('/status', (req, res) => {
  handle(res, () => {
    const raw = String(req.query.ids || '');
    const ids = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) throw httpError(400, 'Falta el parámetro "ids" (lista separada por comas)');
    res.json(getStatus(ids));
  });
});

// GET /api/yt/audio/:id  -> mp3 (u otro audio) cacheado, con soporte de Range
ytRouter.get('/audio/:id', (req, res) => {
  const { id } = req.params;
  if (!VIDEO_ID_RE.test(id)) return res.status(400).json({ error: 'ID inválido' });
  const found = resolveCached(id);
  if (!found || (found.ext !== '.mp3' && isBusy(id))) {
    // Falta el mp3 final (todavía convirtiendo) o no hay nada descargado.
    return res.status(404).json({ error: 'Audio no disponible todavía', id, status: 'not_ready' });
  }
  res.setHeader('Content-Type', CONTENT_TYPES[found.ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.sendFile(found.full, { headers: {} }, (err) => {
    if (err && !res.headersSent) {
      res.status(err.status || 500).json({ error: 'No se pudo leer el archivo de audio' });
    }
  });
});

// GET /api/yt/cache
ytRouter.get('/cache', (req, res) => {
  handle(res, () => {
    res.json(getCacheStats());
  });
});
