import {provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {ModelComparePage} from './model-compare.page';

describe('ModelComparePage', () => {
  const path = '/api/v1/model-versions/compare';
  const comparison = {fromVersionId: 'from-id', toVersionId: 'to-id', changes: []};
  const node = {type: 'INDICATOR', code: 'I1', name: 'Indicador de prueba', description: '', position: 1};

  beforeEach(() => TestBed.configureTestingModule({
    imports: [ModelComparePage], providers: [provideHttpClient(), provideHttpClientTesting()]
  }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function setup() {
    const fixture = TestBed.createComponent(ModelComparePage);
    fixture.componentInstance.from = comparison.fromVersionId;
    fixture.componentInstance.to = comparison.toVersionId;
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const submit = (label: string) => {
      const button = [...root.querySelectorAll('button')].find(element => element.textContent?.trim() === label);
      expect(button).toBeDefined();
      button!.click();
      fixture.detectChanges();
      const request = http.expectOne(req => req.url === path);
      expect(request.request.params.get('from')).toBe(comparison.fromVersionId);
      expect(request.request.params.get('to')).toBe(comparison.toVersionId);
      return request;
    };
    return {fixture, root, http, submit};
  }

  it.each([false, true])(
    'shows a confirmed empty state with unchanged entries present: %s', includeUnchanged => {
      const {fixture, root, http, submit} = setup();
      expect(root.textContent).toContain('Indique las dos versiones');
      http.expectNone(req => req.url === path);
      const request = submit('Comparar');
      expect(root.textContent).toContain('Comparando las versiones');
      request.flush({...comparison, changes: includeUnchanged ? [{key: 'i1', kind: 'UNCHANGED', from: node, to: node}] : []});
      fixture.detectChanges();
      expect(root.textContent).toContain('No se encontraron diferencias');
      expect(root.querySelector('li')).toBeNull();
    });

  it.each(['500', 'red'])('shows the %s failure and retries the comparison', failure => {
    const {fixture, root, submit} = setup();
    const request = submit('Comparar');
    if (failure === '500') request.flush(null, {status: 500, statusText: 'Internal Server Error'});
    else request.error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain(
      failure === '500' ? 'No fue posible comparar' : 'No se pudo conectar');
    expect(root.textContent).not.toMatch(/Indique las dos versiones|No se encontraron diferencias/);

    submit('Reintentar').flush({...comparison, changes: [{key: 'i1', kind: 'ADDED', to: node}]});
    fixture.detectChanges();
    expect(root.querySelector('li')?.textContent).toContain('Indicador de prueba');
    expect(root.querySelector('[role="alert"]')?.textContent?.trim()).toBeFalsy();
  });
});
