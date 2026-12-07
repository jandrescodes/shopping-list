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

    // Until the polyfill ships its own stylesheet only these two keep the
    // panel off screen: the gated rule covers the gap, and only :where()
    // survives a browser that rejects the native :popover-open selector.
    expect(css).toContain('@supports not selector(:popover-open)');
    expect(css).toContain('[popover]:not(.\\:popover-open)');
    expect(css).toContain('#list-menu:where(:popover-open');

    const anchorSupports = css.indexOf('@supports (anchor-name:--a)');
    const anchorSupportsEnd = css.indexOf('}}', anchorSupports);
    expect(anchorSupports).toBeGreaterThan(-1);
    expect(anchorSupportsEnd).toBeGreaterThan(anchorSupports);
    expect(css).toContain('anchor-name:--list-menu-button');
    expect(css).toContain('position-anchor:--list-menu-button');
    expect(css).toContain('position-area:block-end span-inline-end');
    expect(css).toContain('position-try-fallbacks:flip-block');
    for (const declaration of [
        'anchor-name:--list-menu-button',
        'position-anchor:--list-menu-button',
        'position-area:block-end span-inline-end',
        'position-try-fallbacks:flip-block',
    ]) {
        expect(css.indexOf(declaration, anchorSupports)).toBeLessThan(anchorSupportsEnd);
    }
    // Tailwind's baseline placement utilities remain outside the support gate.
    for (const selector of ['.absolute{position:absolute}', '.right-0{', '.mt-1{']) {
        expect(css.indexOf(selector)).toBeGreaterThanOrEqual(0);
        expect(css.indexOf(selector)).toBeLessThan(anchorSupports);
    }
});

test('the menu stays hidden until it is opened when the polyfill path is forced', async ({ page, request }) => {
    const slug = await createList(request, 'Menú con polyfill');
    // Make the feature-detect fail the way an older browser does, so the
    // polyfill chunk is fetched and applied: before it lands, only CSS can
    // keep the panel off screen.
    await page.addInitScript(() => {
        delete HTMLElement.prototype.popover;
    });

    await page.goto(`/l/${slug}`);
    const menu = page.locator('#list-menu');
    const button = page.locator('#list-menu-button');

    await expect(menu).toBeHidden();

    await button.click();
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
});

test('anchor positioning flips the menu above its trigger when space below is insufficient', async ({
    page,
    request,
}) => {
    await page.setViewportSize({ width: 375, height: 500 });
    const slug = await createList(request, 'Menú anclado');
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');
    await button.evaluate((element) => {
        element.style.position = 'fixed';
        element.style.top = '390px';
        element.style.left = '16px';
        element.style.right = 'auto';
    });

    await button.click();
    await expect(menu).toBeVisible();

    const buttonBox = await button.boundingBox();
    const menuBox = await menu.boundingBox();
    expect(buttonBox).not.toBeNull();
    expect(menuBox).not.toBeNull();
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(buttonBox.y);
    expect(menuBox.y).toBeGreaterThanOrEqual(0);
    expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(500);
});

test('all menu items remain reachable inside the short viewport using the menu scroll', async ({
    page,
    request,
}) => {
    await page.setViewportSize({ width: 375, height: 500 });
    const slug = await createList(request, 'Menú con scroll interno');
    await page.goto(`/l/${slug}`);
    await expect(page.locator('#client-item-list')).toBeVisible();

    const button = page.locator('#list-menu-button');
    const menu = page.locator('#list-menu');

    // Add overflow content so this viewport also exercises the menu's own
    // scrolling rather than relying on its current set of short labels.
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
    await button.evaluate((element) => {
        element.style.position = 'fixed';
        element.style.top = '0';
        element.style.right = '16px';
        element.style.left = 'auto';
    });

    await button.click();
    await expect(menu).toBeVisible();

    const initialMenuBox = await menu.boundingBox();
    expect(initialMenuBox).not.toBeNull();
    expect(initialMenuBox.y).toBeGreaterThanOrEqual(0);
    expect(initialMenuBox.y + initialMenuBox.height).toBeLessThanOrEqual(500);
    expect(initialMenuBox.x).toBeGreaterThanOrEqual(0);
    expect(initialMenuBox.x + initialMenuBox.width).toBeLessThanOrEqual(375);

    const { clientHeight, scrollHeight } = await menu.evaluate((element) => ({
        clientHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
    }));
    expect(scrollHeight).toBeGreaterThan(clientHeight);

    const items = menu.locator('button:visible');
    const itemCount = await items.count();
    for (let index = 0; index < itemCount; index++) {
        const item = items.nth(index);
        await item.evaluate((element) => {
            const panel = element.closest('#list-menu');
            panel.scrollTop += element.getBoundingClientRect().top - panel.getBoundingClientRect().top;
        });

        const panelBox = await menu.boundingBox();
        const itemBox = await item.boundingBox();
        expect(panelBox).not.toBeNull();
        expect(itemBox).not.toBeNull();
        expect(panelBox.y).toBeGreaterThanOrEqual(0);
        expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(500);
        expect(panelBox.x).toBeGreaterThanOrEqual(0);
        expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(375);
        expect(itemBox.y).toBeGreaterThanOrEqual(panelBox.y);
        expect(itemBox.y + itemBox.height).toBeLessThanOrEqual(panelBox.y + panelBox.height);
    }
});
