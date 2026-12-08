import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Overlay menu behavior: native closing (light dismiss, Escape) must keep
// Alpine's menuOpen — and therefore aria-expanded — in sync.

async function createList(request, name = 'Feria del sábado') {
    const res = await request.post('/api/lists', { data: { name } });
    expect(res.ok()).toBeTruthy();

    return (await res.json()).slug;
}

test('light dismiss closes the menu and aria-expanded goes back to false', async ({ page, request }) => {
    const slug = await createList(request);
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');

    await button.click();
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');

    // Click outside the popover: the browser closes it (light dismiss)
    // without Alpine knowing, so the sync must update the state.
    await page.click('h1');

    await expect(menu).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
});

test('Escape closes the menu and returns focus to its button', async ({ page, request }) => {
    const slug = await createList(request);
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');

    await button.click();
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');

    const lastItem = menu.locator('button:visible').last();
    await lastItem.focus();
    await expect(lastItem).toBeFocused();
    await page.keyboard.press('Escape');

    await expect(menu).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
});

test('the compiled stylesheet keeps the pre-hide rule and the combined open-state selectors', () => {
    const manifest = JSON.parse(readFileSync('public/build/manifest.json', 'utf8'));
    const css = readFileSync(`public/build/${manifest['resources/css/app.css'].file}`, 'utf8');

    // Text inspection, not behavior: the pre-hide rule only applies where
    // :popover-open does not exist (never in Chromium), so no browser test can
    // exercise it. It guards against someone removing it or the :where() form.
    expect(css).toContain('@supports not selector(:popover-open)');
    expect(css).toContain('[popover]:not(.\\:popover-open)');
    expect(css).toContain('#list-menu:where(:popover-open');
    // Anchor rules stay behind their feature gate (Chromium supports anchors,
    // so only this inspection can notice the gate being dropped).
    expect(css).toContain('@supports (anchor-name:--a)');
    // The polyfill's layer is declared first so Tailwind utilities beat it.
    expect(css.indexOf('@layer popover-polyfill')).toBeGreaterThanOrEqual(0);
    expect(css.indexOf('@layer popover-polyfill')).toBeLessThan(css.indexOf('@layer theme'));
});

test('the compiled stylesheet locks the modal scroll and animates the dialog exit with a reduced-motion fade', () => {
    const manifest = JSON.parse(readFileSync('public/build/manifest.json', 'utf8'));
    const css = readFileSync(`public/build/${manifest['resources/css/app.css'].file}`, 'utf8');

    // Text inspection: the exit transition and the scroll chaining are not
    // observable reliably in headless Chromium, so this guards the rules.
    expect(css).toMatch(/dialog:modal\s*\{[^}]*overscroll-behavior:\s*contain/);
    expect(css).toMatch(/dialog::backdrop\s*\{(?=[^}]*overflow:\s*hidden)[^}]*overscroll-behavior:\s*contain/);
    expect(css).toMatch(/transition-property:[^;}]*display[^;}]*overlay/);
    expect(css).toContain('transition-behavior:allow-discrete');
    expect(css).toContain('@media (prefers-reduced-motion:reduce)');
    expect(css).toContain('@media (prefers-reduced-motion:no-preference)');
});

test('the menu stays hidden until it is opened when the polyfill path is forced', async ({ page, request }) => {
    const slug = await createList(request, 'Menú con polyfill');
    // Make the feature-detect fail the way an older browser does, so the
    // polyfill chunk is fetched and applied: before it lands, only CSS can
    // keep the panel off screen.
    await page.addInitScript(() => {
        delete HTMLElement.prototype.popover;
    });
    const polyfillChunk = page.waitForRequest((req) => /popover-polyfill|popover-[\w-]+\.js/.test(req.url()));

    await page.goto(`/l/${slug}`);
    await polyfillChunk;
    const menu = page.locator('#list-menu');
    const button = page.locator('#list-menu-button');

    await expect(menu).toBeHidden();

    await button.click();
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('the native path never requests the polyfill chunk', async ({ page, request }) => {
    const slug = await createList(request, 'Sin polyfill');
    const requests = [];
    page.on('request', (req) => requests.push(req.url()));

    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    expect(requests.filter((url) => /popover/.test(url))).toEqual([]);
});

test('clicking the button while the menu is open closes it (mouse)', async ({ page, request }) => {
    const slug = await createList(request);
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');
    await button.click();
    await expect(menu).toBeVisible();

    await button.click();
    await expect(menu).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();

    // And it opens again afterwards.
    await button.click();
    await expect(menu).toBeVisible();
});

test.describe('touch', () => {
    test.use({ hasTouch: true, isMobile: true });

    test('tapping the button while the menu is open closes it', async ({ page, request }) => {
        const slug = await createList(request);
        await page.goto(`/l/${slug}`);
        await expect(page.locator('#client-item-list')).toBeVisible();

        const button = page.locator('#list-menu-button');
        const menu = page.locator('#list-menu');
        await button.tap();
        await expect(menu).toBeVisible();

        await button.tap();
        await page.waitForTimeout(300);
        await expect(menu).toBeHidden();
        await expect(button).toHaveAttribute('aria-expanded', 'false');
    });
});

test('the menu renders in the top layer above any stacked content', async ({ page, request }) => {
    const slug = await createList(request);
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    // A full-screen element with an absurd z-index would cover a normal
    // z-10 panel; the top layer ignores it.
    await page.evaluate(() => {
        const cover = document.createElement('div');
        cover.id = 'probe-cover';
        cover.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none';
        document.body.append(cover);
    });
    await page.click('#list-menu-button');
    const box = await page.locator('#list-menu').boundingBox();
    const topIsMenu = await page.evaluate(
        ([x, y]) => document.elementFromPoint(x, y)?.closest('#list-menu') !== null,
        [box.x + box.width / 2, box.y + 20],
    );
    expect(topIsMenu).toBe(true);
});

// Real geometry: the button sits in the header where the layout puts it.
for (const [width, height] of [
    [375, 667],
    [375, 500],
    [667, 375],
    [1280, 800],
]) {
    test(`the open menu stays inside the viewport at ${width}x${height} with every item reachable`, async ({
        page,
        request,
    }) => {
        await page.setViewportSize({ width, height });
        const slug = await createList(request);
        await page.goto(`/l/${slug}`);
        await expect(page.locator('#client-item-list')).toBeVisible();

        const button = page.locator('#list-menu-button');
        const menu = page.locator('#list-menu');
        await button.click();
        await expect(menu).toBeVisible();

        const box = await menu.boundingBox();
        const buttonBox = await button.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
        expect(box.y + box.height).toBeLessThanOrEqual(height);
        // Right-aligned with its button, as before the popover.
        expect(Math.abs(box.x + box.width - (buttonBox.x + buttonBox.width))).toBeLessThanOrEqual(1);

        const { clientHeight, scrollHeight } = await menu.evaluate((el) => ({
            clientHeight: el.clientHeight,
            scrollHeight: el.scrollHeight,
        }));
        const last = menu.locator('button:visible').last();
        await last.scrollIntoViewIfNeeded();
        const lastBox = await last.boundingBox();
        const panel = await menu.boundingBox();
        expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(panel.y + panel.height + 1);
        // Scrolls only when it had to be capped.
        if (scrollHeight > clientHeight) {
            expect(box.y + box.height).toBeLessThanOrEqual(height);
        }
    });
}

test('with more items than the space allows the panel is capped and scrolls internally', async ({
    page,
    request,
}) => {
    await page.setViewportSize({ width: 375, height: 500 });
    const slug = await createList(request, 'Menú con scroll interno');
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');

    // Extra items force overflow so the cap itself is exercised, with the
    // button where the layout really puts it.
    await menu.evaluate((element) => {
        const template = element.querySelector('button');
        for (let index = 0; index < 12; index++) {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = template.className;
            item.textContent = `Viewport test item ${index + 1}`;
            element.append(item);
        }
    });

    await button.click();
    await expect(menu).toBeVisible();

    const box = await menu.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(500);

    const { clientHeight, scrollHeight } = await menu.evaluate((el) => ({
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
    }));
    expect(scrollHeight).toBeGreaterThan(clientHeight);

    const last = menu.locator('button').last();
    await last.scrollIntoViewIfNeeded();
    const lastBox = await last.boundingBox();
    const panel = await menu.boundingBox();
    expect(lastBox.y).toBeGreaterThanOrEqual(panel.y);
    expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(panel.y + panel.height + 1);
});

test('without Anchor Positioning the native panel still opens below its button, right-aligned', async ({
    page,
    request,
}) => {
    await page.setViewportSize({ width: 375, height: 667 });
    const slug = await createList(request);
    // Chromium supports anchors, so the fallback is exercised by reporting no
    // support to the script and neutralising the anchored rule.
    await page.addInitScript(() => {
        const supports = CSS.supports.bind(CSS);
        CSS.supports = (...args) => (String(args[0]).includes('anchor-name') ? false : supports(...args));
    });
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();
    await page.addStyleTag({
        content: `#list-menu:popover-open{
            inset:var(--menu-top,100%) var(--menu-right,0) auto auto!important;margin:var(--menu-margin,0)!important;
            position-area:none!important;position-anchor:none!important;position-try:none!important}`,
    });

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');
    await button.click();
    await expect(menu).toBeVisible();

    const box = await menu.boundingBox();
    const buttonBox = await button.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(buttonBox.y + buttonBox.height);
    expect(box.y + box.height).toBeLessThanOrEqual(667);
    expect(Math.abs(box.x + box.width - (buttonBox.x + buttonBox.width))).toBeLessThanOrEqual(1);
});

// Confirmación de eliminar: diálogo modal nativo. El gesto atrás no se prueba
// aquí: Chromium de escritorio no lo emite al cerrar un diálogo.

async function openDeleteConfirmation(page, slug) {
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();
    await page.click('#list-menu-button');
    await page.getByRole('button', { name: 'Eliminar lista' }).click();
    await expect(page.locator('#confirm-delete')).toBeVisible();
}

test('the delete confirmation opens as a modal with focus on Cancel and an inert page', async ({ page, request }) => {
    const slug = await createList(request);
    await openDeleteConfirmation(page, slug);

    const dialog = page.locator('#confirm-delete');
    await expect(dialog).toHaveAttribute('role', 'alertdialog');
    await expect(dialog).not.toHaveAttribute('aria-modal', /.*/);
    await expect(dialog).not.toHaveAttribute('closedby', /.*/);
    expect(await dialog.evaluate((el) => el.matches(':modal'))).toBe(true);
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();

    await page.locator('#new-item').focus({ timeout: 1000 }).catch(() => {});
    expect(await page.evaluate(() => document.activeElement?.id)).not.toBe('new-item');
});

test('Escape closes the delete confirmation without deleting and returns focus to the menu button', async ({
    page,
    request,
}) => {
    const slug = await createList(request);
    await openDeleteConfirmation(page, slug);

    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-delete')).toBeHidden();
    await expect(page.locator('#list-menu-button')).toBeFocused();
    expect((await request.get(`/api/lists/${slug}`)).status()).toBe(200);
});

test('clicking the backdrop does not close the delete confirmation', async ({ page, request }) => {
    const slug = await createList(request);
    await openDeleteConfirmation(page, slug);

    await page.mouse.click(5, 5);
    await expect(page.locator('#confirm-delete')).toBeVisible();
});

test('the delete confirmation reopens after Escape with its content intact', async ({ page, request }) => {
    const slug = await createList(request);
    await openDeleteConfirmation(page, slug);
    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-delete')).toBeHidden();

    await page.click('#list-menu-button');
    await page.getByRole('button', { name: 'Eliminar lista' }).click();
    const dialog = page.locator('#confirm-delete');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('¿Eliminar «Feria del sábado»?');
    await expect(dialog.getByRole('button', { name: 'Sí, eliminar' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
});

test('Cancel closes the delete confirmation and returns focus to the menu button', async ({ page, request }) => {
    const slug = await createList(request);
    await openDeleteConfirmation(page, slug);

    await page.locator('#confirm-delete').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#confirm-delete')).toBeHidden();
    await expect(page.locator('#list-menu-button')).toBeFocused();
    expect((await request.get(`/api/lists/${slug}`)).status()).toBe(200);
});

test('confirming the deletion removes the list', async ({ page, request }) => {
    const slug = await createList(request);
    await openDeleteConfirmation(page, slug);

    await page.locator('#confirm-delete').getByRole('button', { name: 'Sí, eliminar' }).click();
    await page.waitForURL('**/');
    expect((await request.get(`/api/lists/${slug}`)).status()).toBe(404);
});

// Confirmación de limpiar comprados: mismo diálogo modal nativo.

async function createListWithPurchased(request) {
    const slug = await createList(request, 'Con comprados');
    const created = await request.post(`/api/lists/${slug}/items`, { data: { name: 'Pan' } });
    expect(created.ok()).toBeTruthy();
    const item = await created.json();
    const patched = await request.patch(`/api/lists/${slug}/items/${item.id}`, { data: { is_purchased: true } });
    expect(patched.ok()).toBeTruthy();

    return slug;
}

async function openPurgeConfirmation(page, slug) {
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar comprados' }).click();
    await expect(page.locator('#confirm-purge')).toBeVisible();
}

const purchasedCount = async (request, slug) =>
    (await (await request.get(`/api/lists/${slug}`)).json()).items.filter((i) => i.is_purchased).length;

test('the purge confirmation opens as a modal with focus on Cancel', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);

    const dialog = page.locator('#confirm-purge');
    await expect(dialog).toHaveAttribute('role', 'alertdialog');
    await expect(dialog).not.toHaveAttribute('aria-modal', /.*/);
    await expect(dialog).not.toHaveAttribute('closedby', /.*/);
    expect(await dialog.evaluate((el) => el.matches(':modal'))).toBe(true);
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
});

test('Escape closes the purge confirmation without purging and returns focus to its button', async ({
    page,
    request,
}) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);

    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-purge')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Limpiar comprados' })).toBeFocused();
    expect(await purchasedCount(request, slug)).toBe(1);
});

test('clicking the backdrop does not close the purge confirmation', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);

    await page.mouse.click(5, 5);
    await expect(page.locator('#confirm-purge')).toBeVisible();
});

test('Cancel closes the purge confirmation and returns focus to its button', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);

    await page.locator('#confirm-purge').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.locator('#confirm-purge')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Limpiar comprados' })).toBeFocused();
    expect(await purchasedCount(request, slug)).toBe(1);
});

test('confirming the purge removes purchased items and leaves focus on the new-item input', async ({
    page,
    request,
}) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);

    await page.locator('#confirm-purge').getByRole('button', { name: 'Sí, limpiar' }).click();
    await expect(page.locator('#confirm-purge')).toBeHidden();
    await expect(page.locator('#new-item')).toBeFocused();
    expect(await purchasedCount(request, slug)).toBe(0);
});

// Texto concreto, botones y estado de envío de las confirmaciones.

const addItems = async (request, slug, names) => {
    for (const name of names) {
        expect((await request.post(`/api/lists/${slug}/items`, { data: { name } })).ok()).toBeTruthy();
    }
};

test('the delete confirmation names the list and counts its items', async ({ page, request }) => {
    const slug = await createList(request, 'Feria del sábado');
    await addItems(request, slug, ['Pan', 'Leche']);
    await openDeleteConfirmation(page, slug);

    const dialog = page.locator('#confirm-delete');
    await expect(dialog).toContainText('¿Eliminar «Feria del sábado»?');
    await expect(page.locator('#confirm-delete-detail')).toHaveText('Se borrarán sus 2 ítems. No se puede deshacer.');
    await expect(dialog).toHaveAttribute('aria-describedby', 'confirm-delete-detail');
});

test('the delete confirmation handles an empty list and a single item', async ({ page, request }) => {
    const empty = await createList(request, 'Vacía');
    await openDeleteConfirmation(page, empty);
    await expect(page.locator('#confirm-delete-detail')).toHaveText('Se borrará la lista vacía. No se puede deshacer.');

    const single = await createList(request, 'Una sola');
    await addItems(request, single, ['Pan']);
    await openDeleteConfirmation(page, single);
    await expect(page.locator('#confirm-delete-detail')).toHaveText('Se borrará su único ítem. No se puede deshacer.');
});

test('a list name with HTML is shown as text in the delete confirmation', async ({ page, request }) => {
    const slug = await createList(request, '<b>negrita</b> & <img src=x>');
    await openDeleteConfirmation(page, slug);

    const dialog = page.locator('#confirm-delete');
    await expect(dialog).toContainText('¿Eliminar «<b>negrita</b> & <img src=x>»?');
    await expect(dialog.locator('b, img')).toHaveCount(0);
});

test('the purge confirmation counts the purchased items', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);
    await expect(page.locator('#confirm-purge')).toContainText('¿Quitar 1 ítem comprado?');
    await expect(page.locator('#confirm-purge')).toHaveAttribute('aria-describedby', 'confirm-purge-detail');
    await page.keyboard.press('Escape');

    const two = await request.post(`/api/lists/${slug}/items`, { data: { name: 'Leche' } });
    const item = await two.json();
    await request.patch(`/api/lists/${slug}/items/${item.id}`, { data: { is_purchased: true } });
    await openPurgeConfirmation(page, slug);
    await expect(page.locator('#confirm-purge')).toContainText('¿Quitar 2 ítems comprados?');
});

for (const [name, viewport] of [['375px', { width: 375, height: 667 }], ['1280px', { width: 1280, height: 800 }]]) {
    test(`confirmation buttons are 44px tall and ${viewport.width < 640 ? 'stacked' : 'side by side'} at ${name}`, async ({
        page,
        request,
    }) => {
        await page.setViewportSize(viewport);
        const slug = await createListWithPurchased(request);

        for (const [id, confirmLabel, open] of [
            ['#confirm-delete', 'Sí, eliminar', () => openDeleteConfirmation(page, slug)],
            ['#confirm-purge', 'Sí, limpiar', () => openPurgeConfirmation(page, slug)],
        ]) {
            await open();
            const dialog = page.locator(id);
            await expect(dialog).toHaveCSS('transform', 'none');
            const cancel = await dialog.getByRole('button', { name: 'Cancelar' }).boundingBox();
            const confirm = await dialog.getByRole('button', { name: confirmLabel }).boundingBox();

            expect(cancel.height).toBeGreaterThanOrEqual(44);
            expect(confirm.height).toBeGreaterThanOrEqual(44);
            expect(Math.abs(cancel.width - confirm.width)).toBeLessThanOrEqual(1);
            if (viewport.width < 640) {
                expect(Math.abs(cancel.x - confirm.x)).toBeLessThanOrEqual(1);
                expect(cancel.y).not.toBe(confirm.y);
            } else {
                expect(cancel.y).toBe(confirm.y);
                expect(confirm.x).toBeGreaterThan(cancel.x);
            }
            await page.keyboard.press('Escape');
        }
    });
}

test('the delete button is disabled and shows its progress while the request runs', async ({ page, request }) => {
    const slug = await createList(request);
    await page.route(`**/api/lists/${slug}`, async (route) => {
        if (route.request().method() !== 'DELETE') return route.fallback();
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await route.continue();
    });
    await openDeleteConfirmation(page, slug);

    await page.locator('#confirm-delete').getByRole('button', { name: 'Sí, eliminar' }).click();
    const busy = page.locator('#confirm-delete').getByRole('button', { name: 'Eliminando…' });
    await expect(busy).toBeDisabled();
    await page.waitForURL('**/');
});

test('the purge button is disabled and shows its progress while the request runs', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await page.route('**/items/purge-purchased', async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        await route.continue();
    });
    await openPurgeConfirmation(page, slug);

    await page.locator('#confirm-purge').getByRole('button', { name: 'Sí, limpiar' }).click();
    await expect(page.locator('#confirm-purge').getByRole('button', { name: 'Limpiando…' })).toBeDisabled();
    await expect(page.locator('#confirm-purge')).toBeHidden();
});

test('a failed delete re-enables the button and keeps the dialog usable', async ({ page, request }) => {
    const slug = await createList(request);
    await page.route(`**/api/lists/${slug}`, (route) =>
        route.request().method() === 'DELETE'
            ? route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Server Error"}' })
            : route.fallback());
    await openDeleteConfirmation(page, slug);

    const dialog = page.locator('#confirm-delete');
    await dialog.getByRole('button', { name: 'Sí, eliminar' }).click();
    await expect(dialog.getByRole('button', { name: 'Sí, eliminar' })).toBeEnabled();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#confirm-delete-error')).toBeVisible();
    await expect(dialog.locator('#confirm-delete-error')).toHaveText('No se pudo eliminar la lista.');
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toBeHidden();

    // Al reabrirlo el error anterior ya no está.
    await page.locator('#list-menu-button').click();
    await page.locator('#list-menu button', { hasText: 'Eliminar lista' }).click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#confirm-delete-error')).toBeHidden();
});

test('a failed purge shows its error inside the dialog and re-enables the button', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await page.route('**/items/purge-purchased', (route) =>
        route.fulfill({ status: 500, contentType: 'application/json', body: '{"message":"Server Error"}' }));
    await openPurgeConfirmation(page, slug);

    const dialog = page.locator('#confirm-purge');
    await dialog.getByRole('button', { name: 'Sí, limpiar' }).click();
    await expect(dialog.locator('#confirm-purge-error')).toBeVisible();
    await expect(dialog.locator('#confirm-purge-error')).toHaveText('No se pudo limpiar los comprados.');
    await expect(dialog.getByRole('button', { name: 'Sí, limpiar' })).toBeEnabled();
    await expect(dialog).toBeVisible();
});

// Con un modal abierto la página queda inerte: el cambio de confirmación se
// fuerza por el estado, que es lo que dispara cualquier invocador.
const setConfirmation = (page, key) =>
    page.evaluate((k) => {
        window.Alpine.$data(document.querySelector('#list-app'))[k] = true;
    }, key);

test('opening the delete confirmation while the purge one is open leaves only the delete one open', async ({
    page,
    request,
}) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);

    await setConfirmation(page, 'confirmingDelete');

    await expect(page.locator('#confirm-delete')).toHaveJSProperty('open', true);
    await expect(page.locator('#confirm-purge')).toHaveJSProperty('open', false);
});

test('opening the purge confirmation while the delete one is open leaves only the purge one open', async ({
    page,
    request,
}) => {
    const slug = await createListWithPurchased(request);
    await openDeleteConfirmation(page, slug);

    await setConfirmation(page, 'confirmingPurge');

    await expect(page.locator('#confirm-purge')).toHaveJSProperty('open', true);
    await expect(page.locator('#confirm-delete')).toHaveJSProperty('open', false);
});

test('the purge confirmation reopens after Escape with its content intact', async ({ page, request }) => {
    const slug = await createListWithPurchased(request);
    await openPurgeConfirmation(page, slug);
    await page.keyboard.press('Escape');
    await expect(page.locator('#confirm-purge')).toBeHidden();

    await page.getByRole('button', { name: 'Limpiar comprados' }).click();
    const dialog = page.locator('#confirm-purge');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Sí, limpiar' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
});

for (const [name, input] of [
    ['Moneda', '#currency-input'],
    ['Presupuesto', '#budget-input'],
]) {
    test(`Escape closes the ${name} editor and returns focus to the menu button`, async ({ page, request }) => {
        const slug = await createList(request);
        await page.goto(`/l/${slug}`);
        await page.locator('#list-menu-button').click();
        await page.locator('#list-menu button', { hasText: name }).click();
        await expect(page.locator(input)).toBeFocused();

        await page.keyboard.press('Escape');

        await expect(page.locator(input)).toBeHidden();
        await expect(page.locator('#list-menu-button')).toBeFocused();
    });
}
