import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {AuditEventView} from '../../access/data-access/access.models';
import {EvidenceAuditPage} from './evidence-audit.page';

describe('EvidenceAuditPage', () => {
  let http: HttpTestingController;
  const versionId = '00000000-0000-0000-0000-000000000501';
  const event: AuditEventView = {
    id: 'event-1', occurredAt: '2026-12-08T12:00:00Z', correlationId: 'correlation-1',
    action: 'EVIDENCE_SUBMITTED', objectType: 'EVIDENCE_VERSION', objectId: versionId,
    outcome: 'SUCCESS', reasonCode: null, scopeCareerId: 'career-1', scopeProcessId: 'process-1'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [EvidenceAuditPage],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  function page() {
    const fixture = TestBed.createComponent(EvidenceAuditPage);
    fixture.detectChanges();
    return {fixture, component: fixture.componentInstance, root: fixture.nativeElement as HTMLElement};
  }

  function request(page = 0, objectId?: string) {
    const pending = http.expectOne(req => req.url === '/api/v1/audit-events');
    expect(pending.request.method).toBe('GET');
    expect(pending.request.params.get('objectType')).toBe('EVIDENCE_VERSION');
    expect(pending.request.params.get('objectId')).toBe(objectId ?? null);
    expect(pending.request.params.get('page')).toBe(String(page));
    expect(pending.request.params.get('size')).toBe('50');
    return pending;
  }

  it('queries the real service and shows loading, not an empty result, while pending', () => {
    const {fixture, root} = page();
    const pending = request();
    expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Consultando');
    expect(root.textContent).not.toContain('No hay eventos');
    expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
    pending.flush({items: [], page: 0, size: 50, total: 0});
    fixture.detectChanges();
    expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });

  it('renders an empty state only after a successful empty response', () => {
    const {fixture, root} = page();
    request().flush({items: [], page: 0, size: 50, total: 0});
    fixture.detectChanges();
    expect(root.textContent).toContain('No hay eventos de auditoría de evidencias');
    expect(root.querySelector('table')).toBeNull();
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('nav')).toBeNull();
  });

  it('renders returned events instead of the empty message', () => {
    const {fixture, root} = page();
    request().flush({items: [event], page: 0, size: 50, total: 1});
    fixture.detectChanges();
    expect(root.querySelector('[data-event-id="event-1"]')).not.toBeNull();
    expect(root.textContent).not.toContain('No hay eventos');
    expect(root.textContent).toContain('Página 1 de 1');
    const buttons = root.querySelectorAll<HTMLButtonElement>('nav button');
    expect([...buttons].every(button => button.disabled)).toBe(true);
  });

  it('submits the optional version filter through the form and trims the HTTP parameter', async () => {
    const {fixture, root} = page();
    request().flush({items: [event], page: 0, size: 50, total: 1});
    await fixture.whenStable();
    const input = root.querySelector<HTMLInputElement>('#evidence-audit-version')!;
    input.value = `  ${versionId}  `;
    input.dispatchEvent(new Event('input'));
    root.querySelector('form')!.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true}));
    request(0, versionId).flush({items: [], page: 0, size: 50, total: 0});
    fixture.detectChanges();
    expect(root.querySelector('[data-event-id="event-1"]')).toBeNull();
    expect(root.textContent).toContain('No hay eventos');
  });

  it('paginates both ways using the applied filter, not an unsubmitted edit', () => {
    const {component, fixture, root} = page();
    request().flush({items: [], page: 0, size: 50, total: 0});
    component.versionId = versionId;
    component.search();
    request(0, versionId).flush({items: [event], page: 0, size: 50, total: 51});
    fixture.detectChanges();
    component.versionId = 'unsubmitted-change';
    root.querySelectorAll<HTMLButtonElement>('nav button')[1].click();
    const next = request(1, versionId);
    fixture.detectChanges();
    expect(root.querySelector('nav')).toBeNull();
    next.flush({items: [{...event, id: 'event-51'}], page: 1, size: 50, total: 51});
    fixture.detectChanges();
    expect(root.querySelector('[data-event-id="event-1"]')).toBeNull();
    expect(root.querySelector('[data-event-id="event-51"]')).not.toBeNull();
    expect(root.textContent).toContain('Página 2 de 2');
    const buttons = root.querySelectorAll<HTMLButtonElement>('nav button');
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[1].disabled).toBe(true);
    component.load(2);
    component.load(-1);
    http.expectNone(req => req.url === '/api/v1/audit-events');
    buttons[0].click();
    request(0, versionId).flush({items: [event], page: 0, size: 50, total: 51});
  });

  it('starts a new filter on page zero and allows clearing the filter', () => {
    const {component} = page();
    request().flush({items: [event], page: 0, size: 50, total: 51});
    component.load(1);
    request(1).flush({items: [event], page: 1, size: 50, total: 51});
    component.versionId = versionId;
    component.search();
    request(0, versionId).flush({items: [event], page: 0, size: 50, total: 1});
    expect(component.page()).toBe(0);
    expect(component.total()).toBe(1);
    component.versionId = '  ';
    component.search();
    request().flush({items: [], page: 0, size: 50, total: 0});
  });

  for (const status of [400, 500]) {
    it(`does not present an HTTP ${status} failure as no events and allows retry`, () => {
      const {component, fixture, root} = page();
      request().flush('Failure', {status, statusText: 'Failure'});
      fixture.detectChanges();
      expect(component.loading()).toBe(false);
      expect(root.querySelector('[role="alert"]')?.textContent).toContain('No fue posible consultar');
      expect(root.textContent).not.toContain('No hay eventos');
      expect(root.querySelector('table')).toBeNull();
      expect(root.querySelector('nav')).toBeNull();
      root.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
      request().flush({items: [event], page: 0, size: 50, total: 1});
      fixture.detectChanges();
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(root.querySelector('[data-event-id="event-1"]')).not.toBeNull();
    });
  }

  for (const status of [0, 404, 501, 502, 503, 504]) {
    it(`distinguishes unavailable audit queries (HTTP ${status}) from empty results`, () => {
      const {component, fixture, root} = page();
      const pending = request();
      if (status === 0) pending.error(new ProgressEvent('error'));
      else pending.flush('Unavailable', {status, statusText: 'Unavailable'});
      fixture.detectChanges();
      expect(component.loading()).toBe(false);
      expect(root.querySelector('[role="alert"]')?.textContent).toContain('no está disponible');
      expect(root.textContent).not.toContain('No hay eventos');
      root.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
      request().flush({items: [], page: 0, size: 50, total: 0});
      fixture.detectChanges();
      expect(root.querySelector('[role="alert"]')).toBeNull();
      expect(root.textContent).toContain('No hay eventos');
    });
  }

  for (const status of [401, 403, 503]) {
    it(`handles structured API problems (HTTP ${status}) without exposing server details`, () => {
      const {fixture, root} = page();
      request().flush({
        type: 'about:blank', title: 'Failure', status, detail: 'Internal diagnostics', instance: '/audit-events',
        code: 'AUDIT_QUERY_FAILED', correlationId: 'correlation-1', details: {}
      }, {status, statusText: 'Failure'});
      fixture.detectChanges();
      const message = root.querySelector('[role="alert"]')?.textContent;
      expect(message).toContain(status === 401 ? 'Inicie sesión' : status === 403 ? 'No dispone de permiso' : 'no está disponible');
      expect(root.textContent).not.toContain('No hay eventos');
      expect(root.textContent).not.toContain('Internal diagnostics');
    });
  }

  it('retries a failed page using the same applied filter and page', () => {
    const {component, fixture, root} = page();
    request().flush({items: [], page: 0, size: 50, total: 0});
    component.versionId = versionId;
    component.search();
    request(0, versionId).flush({items: [event], page: 0, size: 50, total: 51});
    component.load(1);
    request(1, versionId).flush('Failure', {status: 503, statusText: 'Unavailable'});
    fixture.detectChanges();
    component.versionId = 'unsubmitted-change';
    root.querySelector<HTMLButtonElement>('button[type="button"]')!.click();
    request(1, versionId).flush({items: [event], page: 1, size: 50, total: 51});
    fixture.detectChanges();
    expect(root.textContent).toContain('Página 2 de 2');
  });

  it('clears stale results when a later query fails', () => {
    const {component, fixture, root} = page();
    request().flush({items: [event], page: 0, size: 50, total: 1});
    component.search();
    request().flush('Failure', {status: 500, statusText: 'Failure'});
    fixture.detectChanges();
    expect(root.querySelector('[data-event-id="event-1"]')).toBeNull();
    expect(root.textContent).not.toContain('No hay eventos');
    expect(root.querySelector('nav')).toBeNull();
  });

  it('cancels an older query when applying a new filter', () => {
    const {component, fixture} = page();
    const old = request();
    component.versionId = versionId;
    component.search();
    expect(old.cancelled).toBe(true);
    expect(component.loading()).toBe(true);
    request(0, versionId).flush({items: [event], page: 0, size: 50, total: 1});
    fixture.detectChanges();
    expect(component.events()).toEqual([event]);
  });

  it('cancels the pending HTTP query when the page is destroyed', () => {
    const {fixture} = page();
    const pending = request();
    fixture.destroy();
    expect(pending.cancelled).toBe(true);
  });
});
