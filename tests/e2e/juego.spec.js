import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';

test('las reacciones se ven en vivo y la pantalla final trae estadísticas', async ({ browser }) => {
  const bot = { proc: null, salida: [] };
  /* La partida entera (crear, arrancar, avanzar hasta el bingo) pasa de
     un minuto: sin esto el test se corta a mitad de camino. */
  test.setTimeout(180_000);
  const ctxHost = await browser.newContext();
  const ctxJug = await browser.newContext();
  try {
    /* ── Host: crea la sala con cartón chico (el bingo sale rápido) ── */
    const host = await ctxHost.newPage();
    await host.goto('/BingoMusical/');
    await host.getByRole('button', { name: 'JUGAR ONLINE' }).click();
    await host.locator('#player-name').fill('Ana');
    await host.getByRole('button', { name: 'CREAR SALA' }).click();
    await expect(host.getByRole('heading', { name: 'SALA' })).toBeVisible();
    const codigo = (await host.locator('.room-header > div').first().textContent()).trim();
    expect(codigo).toMatch(/^[A-Z0-9]{4}$/);
    await host.getByRole('tab', { name: 'Personalizado' }).click();
    await host.getByRole('button', { name: /Chico/ }).click();

    /* ── Bot: entra por socket y tacha cada canción que le suena ── */
    bot.proc = spawn('node', ['scripts/marcar-jugador.mjs', codigo, 'Boti', '--linea'], {
      cwd: process.cwd(),
      stdio: 'pipe',
    });
    bot.proc.stdout.on('data', (d) => bot.salida.push(String(d)));
    bot.proc.stderr.on('data', (d) => bot.salida.push(String(d)));

    /* ── Jugador en otro contexto (otro celular) ── */
    const jug = await ctxJug.newPage();
    await jug.goto(`/BingoMusical/?room=${codigo}`);
    await expect(jug.locator('#room-code')).toHaveValue(codigo);
    await jug.locator('#player-name').fill('Beto');
    await jug.getByRole('button', { name: 'ENTRAR' }).click();
    await expect(jug.getByRole('heading', { name: 'JUGADORES (3)' })).toBeVisible();

    /* ── Arranque ── */
    await host.getByRole('button', { name: 'INICIAR PARTIDA' }).click();
    const empezar = host.getByRole('button', { name: /EMPEZAR/ });
    await expect(empezar).toBeVisible({ timeout: 20_000 });
    await empezar.click();
    await expect(host.getByRole('button', { name: 'Canción siguiente' })).toBeVisible({ timeout: 20_000 });

    /* ── Reacción: el jugador ve el chip de quien tachó ── */
    let chip = false;
    for (let i = 0; i < 6 && !chip; i++) {
      try {
        await expect(jug.locator('.mark-chip').first()).toBeVisible({ timeout: 4000 });
        chip = true;
      } catch {
        /* El chip dura poco: si se escapó, se avanza de canción y el bot
           tacha de nuevo, que es justamente lo que queremos probar. */
        await host.getByRole('button', { name: 'Canción siguiente' }).click();
        await host.waitForTimeout(700);
      }
    }
    expect(chip, 'el jugador nunca vio el chip de reacción').toBe(true);
    await expect(jug.locator('.mark-chip').first()).toContainText('Boti');

    /* ── Hasta que alguien cante bingo ── */
    for (let i = 0; i < 22; i++) {
      if ((await host.locator('.bingo-overlay').count()) > 0) break;
      await host.getByRole('button', { name: 'Canción siguiente' }).click();
      await host.waitForTimeout(450);
    }
    const overlay = host.locator('.bingo-overlay');
    await expect(overlay).toBeVisible({ timeout: 20_000 });

    /* ── Estadísticas en el host ── */
    const filas = overlay.locator('.stat-row');
    await expect(filas).toHaveCount(4);
    await expect(filas.nth(0)).toContainText('Canciones jugadas');
    await expect(filas.nth(1)).toContainText('Marcas de la sala');
    await expect(filas.nth(3)).toContainText('Reacción promedio');
    await expect(overlay.locator('.stat-top')).toContainText('Boti');

    /* ── Y en el jugador ── */
    await expect(jug.locator('.winner-screen .stat-row')).toHaveCount(4, { timeout: 20_000 });
    await expect(jug.locator('.winner-screen .stat-top')).toContainText('Boti');
  } catch (err) {
    /* El log del bot explica dónde se cortó (se une al error). */
    throw new Error(`${err.message}\n--- bot ---\n${bot.salida.join('')}`);
  } finally {
    if (bot.proc) bot.proc.kill();
    await ctxHost.close();
    await ctxJug.close();
  }
});
