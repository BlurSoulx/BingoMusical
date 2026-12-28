import { test, expect } from '@playwright/test';

test('un código que no existe se explica en vez de fallar en silencio', async ({ page }) => {
  await page.goto('/BingoMusical/');
  await page.getByRole('button', { name: 'JUGAR ONLINE' }).click();
  await page.locator('#player-name').fill('Ana');
  await page.locator('#room-code').fill('ZZZZ');
  await page.getByRole('button', { name: 'ENTRAR' }).click();
  await expect(page.locator('#join-error')).toContainText('Esa sala no existe', { timeout: 10_000 });
  /* Sigue en la misma pantalla: no navega a ningún lado roto. */
  await expect(page.getByRole('heading', { name: 'Jugar Online' })).toBeVisible();
});

test('si la sesión guardada apunta a una sala que ya no existe, se avisa', async ({ page }) => {
  await page.goto('/BingoMusical/');
  await page.evaluate(() => {
    localStorage.setItem(
      'bingo-session',
      JSON.stringify({ code: 'ZZZZ', playerName: 'Ana', role: 'player', token: 'x' }),
    );
  });
  await page.reload();
  /* Sin este aviso el usuario volvía a la home sin saber qué pasó. */
  await expect(page.locator('.toast').first()).toContainText('Esa sala no existe', { timeout: 15_000 });
  /* La sesión muerta se limpia para no reintentar en cada carga. */
  await expect.poll(() => page.evaluate(() => localStorage.getItem('bingo-session'))).toBeNull();
});
