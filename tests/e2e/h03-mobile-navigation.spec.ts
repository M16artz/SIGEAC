import { expect, Page, test } from '@playwright/test';

const identity = {
  id: 'user-h03',
  displayName: 'Usuario de prueba H03',
  technical: false,
  assignments: [{
    id: 'assignment-h03',
    roleCode: 'FUNCTIONAL_ADMIN',
    roleName: 'Administrador funcional',
    careerId: 'career-h03',
    processId: null,
    indicatorId: null,
    validFrom: '2026-01-01',
    validTo: '2030-12-31'
  }]
};

async function mockApi(page: Page): Promise<void> {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === '/api/v1/me') return route.fulfill({json: identity});
    if (request.method() !== 'GET') return route.fulfill({json: {id: 'resource-h03', version: 1, status: 'OK'}});
    if (path === '/api/v1/careers/access') return route.fulfill({json: {canManage: false}});
    if (path === '/api/v1/careers' || path === '/api/v1/academic-units') {
      return route.fulfill({json: {items: [], page: 0, size: 20, totalElements: 0}});
    }
    if (path === '/api/v1/users' || path === '/api/v1/audit-events') {
      return route.fulfill({json: {items: [], page: 0, size: 20, total: 0, totalElements: 0}});
    }
    return route.fulfill({json: []});
  });
}

async function insideSidebar(page: Page): Promise<boolean> {
  return page.evaluate(() => Boolean(document.activeElement?.closest('#app-sidebar')));
}

async function openWithKeyboard(page: Page, key: 'Enter' | 'Space' = 'Enter'): Promise<void> {
  const trigger = page.locator('button[aria-controls="app-sidebar"]');
  await trigger.focus();
  await page.keyboard.press(key);
  await expect(page.locator('#app-sidebar')).toBeVisible();
}

async function tabToHref(page: Page, href: string): Promise<boolean> {
  for (let index = 0; index < 8; index++) {
    await page.keyboard.press('Tab');
    const activeHref = await page.evaluate(() => document.activeElement?.getAttribute('href'));
    if (activeHref === href) return true;
  }
  return false;
}

for (const width of [320, 390, 768]) {
  test(`H03 mobile sidebar at ${width}px: closed hidden, keyboard open/close, Escape and navigation`, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await mockApi(page);
    await page.goto('/access');

    const sidebar = page.locator('#app-sidebar');
    const trigger = page.locator('button[aria-controls="app-sidebar"]');
    const main = page.locator('#main-content');
    await expect(sidebar).toBeAttached();
    await expect(trigger).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toHaveAttribute('aria-controls', 'app-sidebar');
    await expect(trigger).toHaveAccessibleName('Abrir navegación de módulos');
    await expect(sidebar).toBeHidden();

    const closed = await page.evaluate(() => {
      const element = document.querySelector<HTMLElement>('#app-sidebar');
      if (!element) return null;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      const hit = document.elementFromPoint(16, 320);
      return {
        visibility: style.visibility,
        pointerEvents: style.pointerEvents,
        transform: style.transform,
        right: rect.right,
        covered: Boolean(hit && element.contains(hit)),
        backdropCount: Array.from(document.querySelectorAll('button[aria-label="Cerrar navegación"]'))
          .filter((button) => !button.closest('#app-sidebar')).length
      };
    });
    expect(closed).not.toBeNull();
    expect(closed?.visibility).toBe('hidden');
    expect(closed?.pointerEvents).toBe('none');
    expect(closed?.transform).not.toBe('none');
    expect(closed?.right).toBeLessThanOrEqual(1);
    expect(closed?.covered).toBe(false);
    expect(closed?.backdropCount).toBe(0);

    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    let enteredSidebar = false;
    for (let index = 0; index < 22; index++) {
      await page.keyboard.press('Tab');
      if (await insideSidebar(page)) {
        enteredSidebar = true;
        break;
      }
    }
    expect(enteredSidebar).toBe(false);

    await openWithKeyboard(page, width === 390 ? 'Space' : 'Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(trigger).toHaveAttribute('aria-label', 'Cerrar navegación de módulos');
    await expect(main).toHaveAttribute('inert', '');
    const close = page.locator('#app-sidebar button[aria-label="Cerrar navegación"]');
    await expect(close).toBeFocused();
    await expect.poll(async () => page.evaluate(() => {
      const rect = document.querySelector<HTMLElement>('#app-sidebar')?.getBoundingClientRect();
      return rect ? Math.abs(rect.x) : 999;
    })).toBeLessThanOrEqual(1);

    const opened = await page.evaluate(() => {
      const element = document.querySelector<HTMLElement>('#app-sidebar');
      if (!element) return null;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        visibility: style.visibility,
        pointerEvents: style.pointerEvents,
        x: rect.x,
        width: rect.width,
        openClass: element.classList.contains('app-sidebar--open'),
        backdropCount: Array.from(document.querySelectorAll('button[aria-label="Cerrar navegación"]'))
          .filter((button) => !button.closest('#app-sidebar')).length
      };
    });
    expect(opened?.visibility).toBe('visible');
    expect(opened?.pointerEvents).toBe('auto');
    expect(Math.abs(opened?.x ?? 99)).toBeLessThanOrEqual(1);
    expect(opened?.width ?? 0).toBeGreaterThan(0);
    expect(opened?.width ?? 999).toBeLessThanOrEqual(365);
    expect(opened?.openClass).toBe(true);
    expect(opened?.backdropCount).toBe(1);

    for (let index = 0; index < 4; index++) {
      await page.keyboard.press('Tab');
      expect(await insideSidebar(page)).toBe(true);
    }
    for (let index = 0; index < 4; index++) {
      await page.keyboard.press('Shift+Tab');
      expect(await insideSidebar(page)).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toHaveAttribute('aria-label', 'Abrir navegación de módulos');
    await expect(trigger).toBeFocused();
    await expect(main).not.toHaveAttribute('inert', '');
    await expect(sidebar).toBeHidden();

    await page.keyboard.press('Enter');
    await expect(sidebar).toBeVisible();
    const backdrop = page.locator('button[aria-label="Cerrar navegación"]').first();
    expect(await backdrop.evaluate((element) => !element.closest('#app-sidebar'))).toBe(true);
    const backdropBox = await backdrop.boundingBox();
    expect(backdropBox).not.toBeNull();
    await backdrop.click({position: {x: (backdropBox?.width ?? 0) - 8, y: 400}});
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(sidebar).toBeHidden();

    await openWithKeyboard(page);
    await expect(close).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(trigger).toBeFocused();
    await expect(sidebar).toBeHidden();

    await openWithKeyboard(page);
    await expect(close).toBeFocused();
    expect(await tabToHref(page, '/access/users')).toBe(true);
    await page.keyboard.press('Enter');
    await page.waitForURL((url) => url.pathname === '/access/users');
    await expect(sidebar).toBeHidden();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toHaveAttribute('aria-label', 'Abrir navegación de módulos');
    await expect(main).not.toHaveAttribute('inert', '');
    await expect(main).toBeFocused();
    expect(await insideSidebar(page)).toBe(false);

    if (width === 768) {
      await openWithKeyboard(page);
      expect(await tabToHref(page, '/access/users')).toBe(true);
      await page.keyboard.press('Enter');
      await expect(sidebar).toBeHidden();
      await expect(main).toBeFocused();

      await openWithKeyboard(page);
      const careers = page.locator('#app-sidebar .module-rail button[aria-label="Carreras"]');
      await careers.focus();
      await page.keyboard.press('Enter');
      await page.waitForURL((url) => url.pathname === '/careers');
      await expect(sidebar).toBeHidden();
      await expect(trigger).toHaveAttribute('aria-expanded', 'false');
      await expect(main).toBeFocused();
    }
  });
}

test('H03 desktop sidebar remains visible, interactive and focusable across resize', async ({page}) => {
  await page.setViewportSize({width: 1440, height: 844});
  await mockApi(page);
  await page.goto('/access');

  const sidebar = page.locator('#app-sidebar');
  const trigger = page.locator('button[aria-controls="app-sidebar"]');
  const main = page.locator('#main-content');
  const link = page.locator('#app-sidebar a[href="/access/users"]');
  await expect(sidebar).toBeVisible();
  await expect(trigger).toBeHidden();
  await expect(main).not.toHaveAttribute('inert', '');

  const desktop = await page.evaluate(() => {
    const element = document.querySelector<HTMLElement>('#app-sidebar');
    const panel = document.querySelector<HTMLElement>('#main-content');
    if (!element || !panel) return null;
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      visibility: style.visibility,
      pointerEvents: style.pointerEvents,
      transform: style.transform,
      x: rect.x,
      width: rect.width,
      paddingLeft: getComputedStyle(panel).paddingLeft,
      backdropCount: Array.from(document.querySelectorAll('button[aria-label="Cerrar navegación"]'))
        .filter((button) => !button.closest('#app-sidebar')).length
    };
  });
  expect(desktop?.visibility).toBe('visible');
  expect(desktop?.pointerEvents).toBe('auto');
  expect(desktop?.transform).toBe('none');
  expect(desktop?.x).toBe(0);
  expect(desktop?.width).toBe(365);
  expect(desktop?.paddingLeft).toBe('365px');
  expect(desktop?.backdropCount).toBe(0);

  await link.focus();
  await expect(link).toBeFocused();
  await page.keyboard.press('Enter');
  await page.waitForURL((url) => url.pathname === '/access/users');
  await expect(sidebar).toBeVisible();

  await link.focus();
  await expect(link).toBeFocused();
  await page.setViewportSize({width: 390, height: 844});
  await expect(sidebar).toBeHidden();
  await expect(trigger).toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(main).not.toHaveAttribute('inert', '');

  await page.setViewportSize({width: 1440, height: 844});
  await expect(sidebar).toBeVisible();
  await expect(trigger).toBeHidden();
  await link.focus();
  await expect(link).toBeFocused();
});
