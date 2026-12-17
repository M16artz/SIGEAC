import {TestBed} from '@angular/core/testing';
import {provideHttpClient} from '@angular/common/http';
import {provideHttpClientTesting} from '@angular/common/http/testing';
import {provideRouter} from '@angular/router';
import {of, Subject} from 'rxjs';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {REVIEW_ROUTES} from '../reviews.routes';
import {ReviewApi} from '../data-access/review-api.service';
import {ProcessApi} from '../../processes/data-access/process-api.service';
import {DocumentReviewInboxPage} from './document-review-inbox.page';
import {ReviewDecisionView, ReviewInboxEntry} from '../data-access/review.models';

describe('DocumentReviewInboxPage', () => {
  const api = {history: vi.fn(), inbox: vi.fn(), decide: vi.fn()};
  const processes = {list: vi.fn()};

  const entry = {
    versionId: '00000000-0000-0000-0000-000000000501',
    evidenceId: '00000000-0000-0000-0000-000000000401',
    processId: '00000000-0000-0000-0000-000000000301',
    careerId: '00000000-0000-0000-0000-000000000201',
    revisionNumber: 1,
    title: 'Informe institucional',
    submitterId: '00000000-0000-0000-0000-000000000101',
    submittedAt: '2026-10-20T15:00:00Z',
    indicatorIds: ['00000000-0000-0000-0000-000000000402'],
    coveredRequiredSourceIds: ['00000000-0000-0000-0000-000000000601', '00000000-0000-0000-0000-000000000602']
  };

  const savedDecision: ReviewDecisionView = {
    id: '00000000-0000-0000-0000-000000000c01',
    versionId: entry.versionId,
    decision: 'OBSERVED',
    justification: 'Revisión documental observada con fundamento.',
    reviewerId: '00000000-0000-0000-0000-000000000c21',
    reviewedAt: '2026-10-23T12:00:00Z',
    selfReviewException: false,
    exceptionReason: null,
    predecessorId: null,
    successorVersionId: null,
    revision: 0,
    outcomes: []
  };

  beforeEach(() => {
    api.history.mockReset();
    api.history.mockReturnValue(of([]));
    api.inbox.mockReset();
    api.inbox.mockReturnValue(of([]));
    api.decide.mockReset();
    api.decide.mockReturnValue(of(savedDecision));
    processes.list.mockReset();
    processes.list.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [DocumentReviewInboxPage],
      providers: [provideHttpClient(), provideHttpClientTesting(),
        provideRouter(REVIEW_ROUTES),
        {provide: ReviewApi, useValue: api},
        {provide: ProcessApi, useValue: processes}
      ]
    });
  });

  it('keeps a single inbox route for the reviewer surface', () => {
    expect(REVIEW_ROUTES.map(route => route.path)).toEqual(['']);
    expect(REVIEW_ROUTES.every(route => route.component !== undefined)).toBe(true);
  });

  it('renders the empty bandéja message when no submissions are pending', () => {
    const fixture = TestBed.createComponent(DocumentReviewInboxPage);
    fixture.componentRef.setInput('processId', '00000000-0000-0000-0000-000000000301');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h2')?.textContent).toContain('Revisión documental');
    expect(element.querySelector('[role="status"]')?.textContent).toContain('No hay versiones pendientes');
  });

  it('lists pending submissions and opens the per-coverage decision form', () => {
    processes.list.mockReturnValue(of([{id: '00000000-0000-0000-0000-000000000301', code: 'P-1', name: 'Proceso'}]));
    api.history.mockReturnValue(of([]));
    api.inbox.mockReturnValue(of([entry]));

    const fixture = TestBed.createComponent(DocumentReviewInboxPage);
    fixture.componentRef.setInput('processId', '00000000-0000-0000-0000-000000000301');
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    const rows = element.querySelectorAll('tbody tr');
    expect(rows.length).toBe(1);
    expect(rows[0].textContent).toContain('Informe institucional');
    (element.querySelector('button[type="button"]') as HTMLButtonElement)?.click();
    fixture.detectChanges();
    expect(element.querySelectorAll('select').length).toBe(3);
  });

  it('renders only the current inbox when responses arrive in reverse order', () => {
    const previous = new Subject<readonly ReviewInboxEntry[]>();
    const current = new Subject<readonly ReviewInboxEntry[]>();
    api.inbox.mockReturnValueOnce(previous).mockReturnValueOnce(current);
    const fixture = TestBed.createComponent(DocumentReviewInboxPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.selectProcess(entry.processId);
    component.selectProcess('current');

    current.next([{...entry, processId: 'current', title: 'Remisión vigente'}]);
    current.complete();
    previous.next([entry]);
    previous.complete();
    fixture.detectChanges();

    const element = fixture.nativeElement as HTMLElement;
    expect([...element.querySelectorAll<HTMLTableRowElement>('tbody tr')].map(row => row.cells[0].textContent?.trim()))
      .toEqual(['Remisión vigente']);
  });

  it.each(['response', 'error'])('ignores a late history %s while loading the current inbox', outcome => {
    const previousHistory = new Subject<readonly ReviewDecisionView[]>();
    const currentInbox = new Subject<readonly ReviewInboxEntry[]>();
    api.history.mockReturnValueOnce(previousHistory);
    api.inbox.mockReturnValueOnce(currentInbox);
    const fixture = TestBed.createComponent(DocumentReviewInboxPage);
    fixture.componentRef.setInput('processId', entry.processId);
    fixture.detectChanges();
    fixture.componentInstance.evaluate(entry);
    fixture.componentRef.setInput('processId', 'current');
    fixture.detectChanges();
    const component = fixture.componentInstance;

    if (outcome === 'error') previousHistory.error(new Error('Historial anterior'));
    else {
      previousHistory.next([]);
      previousHistory.complete();
    }
    expect(component.selected()).toBeNull();
    expect(api.inbox.mock.calls).toEqual([['current']]);
    expect(component.loading()).toBe(true);
    expect(component.error()).toBeNull();
    currentInbox.error(new Error('Bandeja vigente'));
    expect(component.loading()).toBe(false);
    expect(component.error()).toBe('No fue posible consultar la bandeja del revisor.');
  });

  it('keeps the current decision form open when a previous process finishes saving', () => {
    const pending = new Subject<ReviewDecisionView>();
    api.decide.mockReturnValueOnce(pending);
    const fixture = TestBed.createComponent(DocumentReviewInboxPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.selectProcess(entry.processId);
    component.evaluate(entry);
    component.justification.set('Fundamento documental conservado');
    component.record();
    const current = {...entry, versionId: 'current-version', processId: 'current'};
    component.selectProcess(current.processId);
    component.evaluate(current);

    pending.next(savedDecision);
    pending.complete();

    expect(component.selected()).toBe(current);
    expect(api.history.mock.calls).toEqual([[entry.processId], [current.processId]]);
  });

  for (const outcome of ['success', 'error'] as const) {
    it(`blocks duplicate decisions and releases submission after ${outcome}`, () => {
      const pending = new Subject<ReviewDecisionView>();
      api.decide.mockReturnValueOnce(pending);
      const fixture = TestBed.createComponent(DocumentReviewInboxPage);
      fixture.detectChanges();
      const component = fixture.componentInstance;
      component.evaluate(entry);
      component.justification.set('Fundamento documental conservado');
      component.exception.set(true);
      component.exceptionReason.set('Excepción de autorrevisión fundamentada');
      component.setOutcome(component.drafts()[0], 'OBSERVED');
      component.setNote(component.drafts()[0], 'Observación documental fundamentada');
      const drafts = component.drafts();
      component.record();
      component.record();
      fixture.detectChanges();
      const button = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(api.decide).toHaveBeenCalledTimes(1);
      expect(button.disabled).toBe(true);
      if (outcome === 'error') pending.error(new Error('Network error'));
      else {
        pending.next({
          id: 'decision-1', versionId: entry.versionId, decision: 'ACCEPTED',
          justification: component.justification(), reviewerId: 'reviewer-1', reviewedAt: '2026-01-01T00:00:00Z',
          selfReviewException: false, exceptionReason: null, predecessorId: null,
          successorVersionId: null, revision: 0, outcomes: []
        });
        pending.complete();
      }
      fixture.detectChanges();
      expect(component.deciding()).toBe(false);
      if (outcome === 'error') {
        expect(component.selected()).toBe(entry);
        expect(component.justification()).toBe('Fundamento documental conservado');
        expect(component.drafts()).toEqual(drafts);
        expect(component.exception()).toBe(true);
        expect(component.exceptionReason()).toBe('Excepción de autorrevisión fundamentada');
        expect(button.disabled).toBe(false);
      } else component.evaluate(entry);
      component.justification.set('Fundamento documental conservado');
      component.record();
      expect(api.decide).toHaveBeenCalledTimes(2);
      if (outcome === 'error') {
        expect(api.decide.mock.calls[1]).toEqual(api.decide.mock.calls[0]);
      }
    });
  }
});
