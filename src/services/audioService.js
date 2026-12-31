const audio = new Audio();
audio.preload = 'auto';

const preloadCache = new Map();
let currentUrl = null;
let onEndCallback = null;
let onTimeUpdateCallback = null;

audio.addEventListener('ended', () => {
  if (onEndCallback) onEndCallback();
});

audio.addEventListener('timeupdate', () => {
  if (onTimeUpdateCallback) onTimeUpdateCallback(audio.currentTime, audio.duration);
});

export function play(url) {
  if (!url) return;
  currentUrl = url;

  const blob = preloadCache.get(url);
  if (blob) {
    audio.src = URL.createObjectURL(blob);
  } else {
    audio.src = url;
  }

  audio.play().catch(() => {});
  if (onTimeUpdateCallback) onTimeUpdateCallback(0, 0);
}

export function pause() {
  audio.pause();
}

export function resume() {
  audio.play().catch(() => {});
}

/* Url lógica que está cargada en el elemento (null si stop()).
   Sirve para distinguir "reanudar" de "cargar otra". */
export function getCurrentUrl() {
  return currentUrl;
}

export function isPlaying() {
  return !audio.paused;
}

export function stop() {
  audio.pause();
  audio.currentTime = 0;
  currentUrl = null;
}

export function getCurrentTime() {
  return audio.currentTime;
}

export function getDuration() {
  return audio.duration || 0;
}

export function seek(time) {
  audio.currentTime = time;
}

export function setVolume(v) {
  audio.volume = Math.max(0, Math.min(1, v));
}

export function onEnd(cb) {
  onEndCallback = cb;
}

export function onTimeUpdate(cb) {
  onTimeUpdateCallback = cb;
}

export async function preload(urls) {
  const toPreload = urls.filter((u) => u && !preloadCache.has(u));

  const batch = toPreload.slice(0, 10);
  for (const url of batch) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const blob = await res.blob();
        preloadCache.set(url, blob);
      }
    } catch {
      preloadCache.set(url, null);
    }
  }
}

export function clearCache() {
  preloadCache.forEach((_, url) => {
    URL.revokeObjectURL(url);
  });
  preloadCache.clear();
}

export function getAudio() {
  return audio;
}
