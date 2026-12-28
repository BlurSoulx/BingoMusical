import { test, expect } from '@playwright/test';

test('la home ofrece jugar online o local', async ({ page }) => {
  await page.goto('/BingoMusical/');
  await expect(page.getByRole('button', { name: 'JUGAR ONLINE' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Jugar Local' })).toBeVisible();
  await expect(page).toHaveTitle('Tachados');
});

test('la home muestra el número de versión actual', async ({ page }) => {
  await page.goto('/BingoMusical/');
  /* El formato tiene que seguir siendo semver: si se rompe, es que
     alguien escribió el número a mano en otro lado. */
  await expect(page.locator('.home-version')).toHaveText(/^v\d+\.\d+\.\d+$/);
});

test('el link de invitación abre la pantalla de unirse con el código listo', async ({ page }) => {
  /* Minúsculas y basura de más: se tienen que sanear igual. */
  await page.goto('/BingoMusical/?room=9ryj');
  await expect(page.getByRole('heading', { name: 'Jugar Online' })).toBeVisible();
  await expect(page.locator('#room-code')).toHaveValue('9RYJ');
  /* La URL se limpia para que el link no se re-aplique al navegar. */
  await expect(page).toHaveURL(/\/BingoMusical\/?$/);
});

test('el nombre escrito queda guardado para la próxima', async ({ page }) => {
  await page.goto('/BingoMusical/');
  await page.getByRole('button', { name: 'JUGAR ONLINE' }).click();
  await page.locator('#player-name').fill('Facu');
  await page.locator('#player-name').blur();
  await page.reload();
  await page.getByRole('button', { name: 'JUGAR ONLINE' }).click();
  await expect(page.locator('#player-name')).toHaveValue('Facu');
});
