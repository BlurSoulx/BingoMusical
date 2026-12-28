import { test, expect } from '@playwright/test';

test('el modo local arma el bingo y se puede avanzar de canción', async ({ page }) => {
  await page.goto('/BingoMusical/');
  await page.getByRole('button', { name: 'Jugar Local' }).click();
  await expect(page.getByRole('heading', { name: 'Configurar Bingo' })).toBeVisible();

  /* Sin playlist: se usa el catálogo local desde la pestaña Personalizado. */
  await page.getByRole('tab', { name: 'Personalizado' }).click();
  await page.getByRole('button', { name: /Ver Preview/ }).click();
  await page.getByRole('button', { name: 'GENERAR BINGOS' }).click();

  /* Las canciones tardan en cargar: hay que elegir una card para poder jugar. */
  const primera = page.locator('.cards-head').first();
  await expect(primera).toBeVisible({ timeout: 45_000 });
  await primera.click();
  const jugar = page.getByRole('button', { name: 'JUGAR CON ESTA CARD' });
  await expect(jugar).toBeEnabled({ timeout: 10_000 });
  await jugar.click();

  await expect(page.locator('.now-playing-song')).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.game-progress span').first()).toContainText('Canción 1 /');

  await page.getByRole('button', { name: 'Canción siguiente' }).click();
  await expect(page.locator('.game-progress span').first()).toContainText('Canción 2 /', { timeout: 10_000 });
});
