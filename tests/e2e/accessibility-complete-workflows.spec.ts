import {expect, request, test} from '@playwright/test';

// Run against the explicit sqlite-test,d6-mvp-test,d9-archive-test fixture, without HTTP mocks.
const processId = 'd7000000-0000-0000-0000-000000000003';
const evidenceProcessId = 'd6000000-0000-0000-0000-000000000003';
const baseURL = process.env['SEC_WEB_BASE_URL'] ?? 'http://127.0.0.1:14206';
let evidenceVersionId = 'ffffffff-ffff-4fff-8fff-ffffffffffff';

test.beforeAll(async () => {
  const api = await request.newContext({baseURL});
  try {
    const adminLogin = await api.post('/api/v1/sessions', {
      data: {username: 'admin', password: 'Synthetic-Admin-2026'}
    });
    if (!adminLogin.ok()) return;
    const processes = await api.get('/api/v1/processes?page=0&size=100');
    if (!processes.ok()) return;
    const rows = ((await processes.json()) as {data?: Array<{id: string; indicators?: Array<{id: string}>}>}).data ?? [];
    const process = rows.find((row) => row.id === evidenceProcessId) ?? rows.find((row) => row.indicators?.length);
    if (!process?.indicators?.length) return;
    const login = await api.post('/api/v1/sessions', {
      data: {username: 'responsable', password: 'Synthetic-User-2026'}
    });
    if (!login.ok()) return;
    const session = ((await login.json()) as {data?: {csrfToken?: string}}).data;
    const created = await api.post('/api/v1/evidences', {
      headers: {'X-CSRF-TOKEN': session?.csrfToken ?? ''},
      data: {
        processId: process.id,
        title: 'Evidencia sintética de accesibilidad',
        description: 'Registro sintético para recorridos de accesibilidad.',
        provenance: 'Prueba de software con datos sintéticos.',
        coveredFrom: '2026-01-01',
        coveredTo: '2026-12-31',
        indicatorIds: process.indicators.map((indicator) => indicator.id)
      }
    });
    if (created.ok()) {
      const version = ((await created.json()) as {data?: {id: string}}).data;
      if (version?.id) evidenceVersionId = version.id;
    }
  } catch {
    // The evidence screens fall back to their readable API error state.
  } finally {
    await api.dispose();
  }
});

// 29 authenticated screens + the login screen = the 30 routes declared in the app.
const screens = [
  {path: '/access', user: 'admin'},
  {path: '/access/users', user: 'admin'},
  {path: '/access/conflicts', user: 'admin'},
  {path: '/access/audit', user: 'admin'},
  {path: '/careers', user: 'admin'},
  {path: '/models', user: 'admin'},
  {path: '/models/history', user: 'admin'},
  {path: '/models/compare', user: 'admin'},
  {path: '/models/audit', user: 'admin'},
  {path: '/processes', user: 'coordinador'},
  {path: `/processes/${processId}`, user: 'coordinador'},
  {path: `/processes/${processId}/planning`, user: 'coordinador'},
  {path: `/processes/${processId}/activities`, user: 'coordinador'},
  {path: '/evidence', user: 'responsable'},
  {path: '/evidence/new', user: 'responsable'},
  {path: '/evidence/versions/{version}', user: 'responsable'},
  {path: '/evidence/versions/{version}/edit', user: 'responsable'},
  {path: '/evidence/versions/{version}/history', user: 'responsable'},
  {path: '/evidence/audit', user: 'admin'},
  {path: '/reviews', user: 'revisor'},
  {path: '/reporting', user: 'coordinador'},
  {path: '/reporting/history', user: 'coordinador'},
  {path: '/reporting/closure', user: 'coordinador'},
  {path: '/evaluations', user: 'evaluador'},
  {path: '/evaluations/quantitative', user: 'evaluador'},
  {path: '/evaluations/reconciliation', user: 'evaluador'},
  {path: '/reports', user: 'coordinador'},
  {path: '/improvement', user: 'coordinador'},
  {path: '/archive', user: 'coordinador'}
];

for (const screen of screens) {
  test(`keyboard, landmarks and control names: ${screen.path}`, async ({page}) => {
    const path = screen.path.replace('{version}', evidenceVersionId);
    await page.goto(`/access/login?returnUrl=${encodeURIComponent(path)}`);
    await expect(page.locator('#username')).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', {name: 'Saltar al contenido principal'});
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#username')).toBeFocused();
    await page.keyboard.type(screen.user);
    await page.keyboard.press('Tab');
    await expect(page.locator('#password')).toBeFocused();
    await page.keyboard.type(screen.user === 'admin' ? 'Synthetic-Admin-2026' : 'Synthetic-User-2026');
    await page.keyboard.press('Tab');
    const passwordToggle = page.getByRole('button', {name: /^(Mostrar|Ocultar) contraseña$/});
    await expect(passwordToggle).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', {name: 'Ingresar', exact: true})).toBeFocused();
    await page.keyboard.press('Enter');
    await page.waitForURL(url => url.pathname === path);
    await expect(page.getByRole('heading', {level: 2}).first()).toBeVisible();

    // Select the fixture process with the keyboard to expose dynamic forms.
    const processes = page.locator('select').filter({has: page.locator(`option[value="${processId}"]`)}).first();
    if (await processes.count()) {
      await processes.focus();
      await processes.press('Home');
      const options = await processes.locator('option').evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value));
      for (let i = 0; i < options.indexOf(processId); i++) await processes.press('ArrowDown');
      await processes.press('Tab');
      await expect(processes).toHaveValue(processId);
    }
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('navigation', {name: 'Navegación principal'})).toBeVisible();
    if (['/reports', '/improvement', '/archive'].includes(path)) {
      await expect(page.locator(`nav[aria-label="Navegación principal"] a[href="${path}"]`)).toBeVisible();
    }
    for (const control of await page.locator('main input:not([type="hidden"]), main select, main textarea, main button').all()) {
      if (await control.isVisible()) await expect(control).toHaveAccessibleName(/\S/);
    }
    for (const header of await page.locator('main th').all()) {
      await expect(header).toHaveAttribute('scope', /^(col|row|colgroup|rowgroup)$/);
    }
    // The next tab enters a control inside the main content.
    await page.locator('#main-content').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('main :focus')).toHaveCount(1);
    await expect(page.locator('footer')).toContainText('no constituye acreditación');
  });
}

test('invalid login exposes a readable live error with keyboard recovery', async ({page}) => {
  await page.goto('/access/login');
  await page.getByRole('button', {name: 'Ingresar', exact: true}).click();
  await expect(page.getByRole('alert')).toHaveCount(2);
  for (const alert of await page.getByRole('alert').all()) await expect(alert).toContainText(/Ingrese/);
  await page.locator('#username').focus();
  await page.keyboard.type('coordinador');
  await page.keyboard.press('Tab');
  await expect(page.locator('#password')).toBeFocused();
});

test('mobile sidebar at 390x844 traps focus, closes with Escape and restores the trigger', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/access/login?returnUrl=%2Faccess');
  await page.locator('#username').fill('admin');
  await page.locator('#password').fill('Synthetic-Admin-2026');
  await page.getByRole('button', {name: 'Ingresar', exact: true}).click();
  await page.waitForURL(url => url.pathname === '/access');

  const trigger = page.locator('button[aria-controls="app-sidebar"]');
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveAttribute('aria-label', 'Abrir navegación de módulos');
  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(trigger).toHaveAttribute('aria-label', 'Cerrar navegación de módulos');
  await expect(page.locator('#main-content')).toHaveAttribute('inert', '');
  const close = page.locator('#app-sidebar button[aria-label="Cerrar navegación"]');
  await expect(close).toBeFocused();
  await expect(page.locator('#app-sidebar')).toBeVisible();

  // Focus stays inside the open sidebar while tabbing.
  await page.keyboard.press('Tab');
  await expect.poll(() => page.evaluate(() =>
    Boolean(document.activeElement?.closest('#app-sidebar')))).toBe(true);

  await page.keyboard.press('Escape');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toHaveAttribute('aria-label', 'Abrir navegación de módulos');
  await expect(trigger).toBeFocused();
  await expect(page.locator('#main-content')).not.toHaveAttribute('inert', '');

  const overflow = await page.locator('.main-scroll').evaluate(element =>
    element.scrollWidth - element.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
