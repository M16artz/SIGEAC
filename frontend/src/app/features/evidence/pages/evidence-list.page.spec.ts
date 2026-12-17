import {TestBed} from '@angular/core/testing';
import {provideRouter} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';
import {of, Subject} from 'rxjs';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {EvidenceApi} from '../data-access/evidence-api.service';
import {ProcessApi} from '../../processes/data-access/process-api.service';
import {EVIDENCE_ROUTES} from '../evidence.routes';
import {EvidenceListPage} from './evidence-list.page';

describe('EvidenceListPage', () => {
  const api = {list: vi.fn()};
  const processes = {list: vi.fn()};

  beforeEach(() => {
    api.list.mockReset();
    api.list.mockReturnValue(of({items: [], page: {page: 0, size: 20, totalElements: 0, totalPages: 0}}));
    processes.list.mockReset();
    processes.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [EvidenceListPage],
      providers: [
        provideRouter(EVIDENCE_ROUTES),
        {provide: EvidenceApi, useValue: api},
        {provide: ProcessApi, useValue: processes}
      ]
    });
  });

  it('declares list, new, version detail and edit routes without reusing the placeholder page', () => {
    expect(EVIDENCE_ROUTES.map(route => route.path)).toEqual(
      ['', 'new', 'versions/:versionId', 'versions/:versionId/edit', 'versions/:versionId/history', 'audit']);
    expect(EVIDENCE_ROUTES.every(route => route.component !== undefined)).toBe(true);
  });

  it('renders an accessible empty result and a route to create a draft', () => {
    const fixture = TestBed.createComponent(EvidenceListPage);
    fixture.componentRef.setInput('processId', '00000000-0000-0000-0000-000000000301');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h2')?.textContent).toContain('Evidencias');
    expect(element.querySelector('[role="status"]')?.textContent).toContain('No hay evidencias');
    expect(element.querySelector<HTMLAnchorElement>('a[href*="/new"]')?.textContent).toContain('Nueva evidencia');
  });

  it('links each evidence to the history of its own latest version', async () => {
    api.list.mockReturnValue(of({items: [
      {id: 'e1', latestRevisionNumber: 2, latestVersion: {id: 'v2', title: 'Primera', status: 'SUBMITTED'}},
      {id: 'e2', latestRevisionNumber: 1, latestVersion: {id: 'v3', title: 'Segunda', status: 'SUBMITTED'}}
    ]}));
    processes.list.mockReturnValue(of([{id: 'process', code: 'P1', name: 'Proceso'}]));
    TestBed.configureTestingModule({providers: [provideRouter([{path: 'evidence', component: EvidenceListPage}])]});
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/evidence', EvidenceListPage);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect([...root.querySelectorAll<HTMLAnchorElement>('a[href$="/history"]')].map(a => a.getAttribute('href')))
      .toEqual(['/evidence/versions/v2/history', '/evidence/versions/v3/history']);
  });

  it('renders only the current process when responses arrive in reverse order', () => {
    const page = (id: string, title: string) => ({items: [
      {id, latestRevisionNumber: 1, latestVersion: {id, title, status: 'SUBMITTED'}}
    ]});
    const previous = new Subject<ReturnType<typeof page>>();
    const current = new Subject<ReturnType<typeof page>>();
    api.list.mockReturnValueOnce(previous).mockReturnValueOnce(current);
    const fixture = TestBed.createComponent(EvidenceListPage);
    fixture.componentRef.setInput('processId', 'previous');
    fixture.detectChanges();
    fixture.componentRef.setInput('processId', 'current');
    fixture.detectChanges();

    current.next(page('v-current', 'Evidencia vigente'));
    current.complete();
    previous.next(page('v-previous', 'Evidencia anterior'));
    previous.complete();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect([...element.querySelectorAll<HTMLTableRowElement>('tbody tr')].map(row => row.cells[0].textContent?.trim()))
      .toEqual(['Evidencia vigente']);
    expect(element.querySelector('.sigeac-page-body')?.getAttribute('aria-busy')).toBe('false');
  });

  it('ignores an abandoned error and resets the query when clearing the selection', () => {
    const previous = new Subject<never>();
    const current = new Subject<never>();
    api.list.mockReturnValueOnce(previous).mockReturnValueOnce(current);
    const fixture = TestBed.createComponent(EvidenceListPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.selectProcess('previous');
    component.selectProcess('current');

    previous.error(new Error('Solicitud anterior'));
    expect(component.loading()).toBe(true);
    expect(component.error()).toBeNull();
    current.error(new Error('Solicitud vigente'));
    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('No fue posible consultar las evidencias.');

    const cleared = new Subject<never>();
    api.list.mockReturnValueOnce(cleared);
    component.selectProcess('current');
    component.selectProcess('');
    cleared.error(new Error('Solicitud sin selección'));
    expect(component.loading()).toBe(false);
    expect(component.error()).toBeNull();
    expect(component.items()).toEqual([]);
  });
});
