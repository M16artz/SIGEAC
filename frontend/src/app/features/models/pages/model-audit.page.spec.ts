import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {ModelAuditPage} from './model-audit.page';

describe('ModelAuditPage', () => {
  const path = '/api/v1/model-audit-events';
  const event = {
    id: 'event-1', occurredAt: '2026-12-08T13:00:00Z', action: 'MODEL_PUBLISHED', outcome: 'SUCCESS',
    objectType: 'MODEL_VERSION', objectId: 'version-1', correlationId: 'correlation-1', reasonCode: null
  };

  beforeEach(() => TestBed.configureTestingModule({
    imports: [ModelAuditPage], providers: [provideHttpClient(), provideHttpClientTesting()]
  }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function setup() {
    const fixture = TestBed.createComponent(ModelAuditPage);
    fixture.componentInstance.versionId = 'version-1';
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const submit = (label: string) => {
      const button = [...root.querySelectorAll('button')].find(element => element.textContent?.trim() === label);
      expect(button).toBeDefined();
      button!.click();
      fixture.detectChanges();
      const request = http.expectOne(req => req.url === path);
      expect(request.request.params.get('versionId')).toBe('version-1');
      return request;
    };
    return {fixture, root, http, submit};
  }

  it('distinguishes initial, loading and successful empty states', () => {
    const {fixture, root, http, submit} = setup();
    expect(root.textContent).toContain('Consulte la auditoría de modelos');
    http.expectNone(req => req.url === path);
    const request = submit('Consultar');
    expect(root.textContent).toContain('Consultando los eventos');
    request.flush({items: [], total: 0});
    fixture.detectChanges();
    expect(root.textContent).toContain('No hay eventos de auditoría');
    expect(root.querySelector('table')).toBeNull();
  });

  it.each(['500', 'red'])('shows the %s failure and retries to a readable event', failure => {
    const {fixture, root, submit} = setup();
    const request = submit('Consultar');
    if (failure === '500') request.flush(null, {status: 500, statusText: 'Internal Server Error'});
    else request.error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      failure === '500' ? 'No fue posible consultar' : 'No se pudo conectar');
    expect(root.textContent).not.toMatch(/Consulte la auditoría de modelos|No hay eventos de auditoría/);

    submit('Reintentar').flush({items: [event], total: 1});
    fixture.detectChanges();
    expect(root.querySelector('tbody')?.textContent).toContain('Modelo publicado');
    expect(root.querySelector('pre')).toBeNull();
    expect(root.textContent).not.toContain(event.correlationId);
    root.querySelector<HTMLButtonElement>('.audit-events-toggle')!.click();
    fixture.detectChanges();
    expect(root.textContent).toContain(event.correlationId);
  });
});
