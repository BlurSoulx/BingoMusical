import { test, expect } from '@playwright/test';

test('el host crea la sala y otro entra por el link con su cartón de vista previa', async ({ browser }) => {
  const ctxHost = await browser.newContext();
  const host = await ctxHost.newPage();
  await host.goto('/BingoMusical/');
  await host.getByRole('button', { name: 'JUGAR ONLINE' }).click();
  await host.locator('#player-name').fill('Ana');
  await host.getByRole('button', { name: 'CREAR SALA' }).click();
  await expect(host.getByRole('heading', { name: 'SALA' })).toBeVisible();

  const codigo = (await host.locator('.room-header > div').first().textContent()).trim();
  expect(codigo).toMatch(/^[A-Z0-9]{4}$/);
  await expect(host.getByRole('button', { name: 'COMPARTIR LINK' })).toBeVisible();

  /* Otra pestaña = otro contexto = otro almacenamiento (como un celular). */
  const ctxJugador = await browser.newContext();
  const jugador = await ctxJugador.newPage();
  await jugador.goto(`/BingoMusical/?room=${codigo}`);
  await expect(jugador.locator('#room-code')).toHaveValue(codigo);
  await jugador.locator('#player-name').fill('Beto');
  await jugador.getByRole('button', { name: 'ENTRAR' }).click();

  await expect(jugador.getByRole('heading', { name: 'JUGADORES (2)' })).toBeVisible();
  await expect(host.getByRole('heading', { name: 'JUGADORES (2)' })).toBeVisible();
  /* Mientras el host configura, el jugador ya ve su cartón (vista previa). */
  await expect(jugador.getByRole('heading', { name: 'TU CARTÓN' })).toBeVisible();
  await expect(jugador.locator('#preview-card .bingo-cell').first()).toBeVisible();

  await ctxHost.close();
  await ctxJugador.close();
});
