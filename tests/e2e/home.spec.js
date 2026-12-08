import { expect, test } from '@playwright/test';

test('an empty name shows an inline error and sends no request', async ({ page }) => {
    let created = false;
    await page.route('**/api/lists', (route) => {
        created = true;
        return route.fallback();
    });
    await page.goto('/');

    const error = page.getByText('Escribe un nombre para la lista.');
    await page.getByRole('button', { name: 'Crear' }).click();
    await expect(error).toBeVisible();

    await page.fill('#list-name', '   ');
    await page.getByRole('button', { name: 'Crear' }).click();
    await expect(error).toBeVisible();

    await page.fill('#list-name', 'F');
    await expect(error).toBeHidden();
    expect(created).toBe(false);
    await expect(page.locator('#list-name')).toHaveAttribute('maxlength', '60');
});
