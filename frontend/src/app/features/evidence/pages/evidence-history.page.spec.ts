import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, Router, convertToParamMap, provideRouter} from '@angular/router';
import {BehaviorSubject, EMPTY, Subject, of, throwError} from 'rxjs';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ApiResource} from '../../../core/http/api-client';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {AccessSessionService} from '../../access/data-access/access-session.service';
import {CurrentIdentity} from '../../access/data-access/access.models';
import {EvidenceApi} from '../data-access/evidence-api.service';
import {EvidenceVersionView} from '../data-access/evidence.models';
import {EvidenceHistoryPage} from './evidence-history.page';

describe('EvidenceHistoryPage', () => {
  const api = {getVersion: vi.fn(), getEvidence: vi.fn(), createSuccessor: vi.fn()};
  const notifications = {success: vi.fn()};
  const identity = signal<CurrentIdentity | null>(null);
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const versions = [version('a2', 'a', 'a1'), version('a1', 'a'), version('b1', 'b')];

  beforeEach(() => {
    vi.resetAllMocks();
    params = new BehaviorSubject(convertToParamMap({versionId: 'a2'}));
    identity.set({id: 'responsible', displayName: 'Responsable', technical: false, assignments: [{
      id: 'assignment', roleCode: 'RESPONSIBLE', roleName: 'Responsable', careerId: 'career',
      processId: 'process', indicatorId: null, validFrom: '2026-01-01', validTo: '2027-01-01'
    }]});
    api.getVersion.mockImplementation((id: string) => of({body: versions.find(v => v.id === id), etag: '"0"'}));
    api.getEvidence.mockImplementation((id: string) => of({id, latestVersion: versions.find(v => v.evidenceId === id)}));
    TestBed.configureTestingModule({
      imports: [EvidenceHistoryPage],
      providers: [
        provideRouter([]),
        {provide: EvidenceApi, useValue: api},
        {provide: ActivatedRoute, useValue: {paramMap: params}},
        {provide: AccessSessionService, useValue: {identity}},
        {provide: NotificationService, useValue: notifications}
      ]
    });
  });

  function page() {
    const fixture = TestBed.createComponent(EvidenceHistoryPage);
    fixture.detectChanges();
    return {fixture, component: fixture.componentInstance, root: fixture.nativeElement as HTMLElement};
  }

  it('loads the complete evidence history even when opening an older version, with exact links', () => {
    params.next(convertToParamMap({versionId: 'a1'}));
    const {component, root} = page();
    expect(api.getEvidence).toHaveBeenCalledWith('a');
    expect(component.versions().map(v => v.id)).toEqual(['a2', 'a1']);
    expect([...root.querySelectorAll('ol a')].map(a => a.getAttribute('href')))
      .toEqual(['/evidence/versions/a2', '/evidence/versions/a1']);
    expect(root.querySelector('p a')?.getAttribute('href')).toBe('/evidence/versions/a1');
  });

  it('replaces history when navigating to another evidence on the same page instance', () => {
    const {component, fixture, root} = page();
    params.next(convertToParamMap({versionId: 'b1'}));
    fixture.detectChanges();
    expect(api.getEvidence).toHaveBeenLastCalledWith('b');
    expect(component.versions().map(v => v.id)).toEqual(['b1']);
    expect(root.textContent).not.toContain('Evidencia a');
    expect(root.querySelector('ol a')?.getAttribute('href')).toBe('/evidence/versions/b1');
  });

  it('discards a pending history response when the evidence changes', () => {
    const pending = new Subject<ApiResource<EvidenceVersionView>>();
    api.getVersion.mockReturnValueOnce(pending);
    const {component, fixture} = page();
    params.next(convertToParamMap({versionId: 'b1'}));
    pending.next({body: versions[0], etag: '"0"'});
    pending.complete();
    fixture.detectChanges();
    expect(component.versions().map(v => v.id)).toEqual(['b1']);
    expect(component.loading()).toBe(false);
  });

  it('shows loading and prevents successor creation before the history is ready', () => {
    api.getVersion.mockReturnValueOnce(new Subject());
    const {component, root} = page();
    expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Consultando');
    component.createSuccessor();
    expect(api.createSuccessor).not.toHaveBeenCalled();
  });

  it('shows an empty history without offering successor creation', () => {
    api.getVersion.mockReturnValueOnce(EMPTY);
    const {root} = page();
    expect(root.querySelector('[role="status"]')?.textContent).toContain('No hay versiones');
    expect(root.querySelector('button')).toBeNull();
  });

  for (const failureAt of ['version', 'evidence', 'predecessor']) {
    it(`reports ${failureAt} failures instead of displaying a partial or empty history`, () => {
      if (failureAt === 'version') api.getVersion.mockReturnValueOnce(throwError(() => new Error('Denied')));
      if (failureAt === 'evidence') api.getEvidence.mockReturnValueOnce(throwError(() => new Error('Denied')));
      if (failureAt === 'predecessor') api.getVersion.mockImplementation((id: string) => id === 'a1'
        ? throwError(() => new Error('Denied')) : of({body: versions[0], etag: '"0"'}));
      const {component, root} = page();
      expect(component.loading()).toBe(false);
      expect(component.versions()).toEqual([]);
      expect(root.querySelector('[role="alert"]')?.textContent).toContain('No fue posible consultar');
      expect(root.textContent).not.toContain('No hay versiones');
      expect(root.querySelector('button')).toBeNull();
    });
  }

  it('handles a missing version parameter without requests', () => {
    params.next(convertToParamMap({}));
    const {root} = page();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Versión no especificada');
    expect(api.getVersion).not.toHaveBeenCalled();
  });

  for (const permission of ['no-session', 'technical', 'reviewer'] as const) {
    it(`does not offer or invoke successor creation for ${permission}`, () => {
      const responsible = identity()!;
      identity.set(permission === 'no-session' ? null : {
        ...responsible, technical: permission === 'technical',
        assignments: permission === 'reviewer' ? [{...responsible.assignments[0], roleCode: 'REVIEWER'}] : responsible.assignments
      });
      const {component, root} = page();
      expect(root.querySelector('button')).toBeNull();
      component.createSuccessor();
      expect(api.createSuccessor).not.toHaveBeenCalled();
    });
  }

  it('does not create a successor when the latest version is still a draft', () => {
    api.getVersion.mockImplementation((id: string) => of({body: {...versions.find(v => v.id === id), status: 'DRAFT'}, etag: '"0"'}));
    const {component, root} = page();
    component.createSuccessor();
    expect(root.querySelector('button')).toBeNull();
    expect(api.createSuccessor).not.toHaveBeenCalled();
  });

  it('creates one successor from the latest version and navigates to the returned draft', () => {
    params.next(convertToParamMap({versionId: 'a1'}));
    const pending = new Subject<EvidenceVersionView>();
    api.createSuccessor.mockReturnValueOnce(pending);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const {component, fixture, root} = page();
    root.querySelector('button')!.click();
    component.createSuccessor();
    fixture.detectChanges();
    expect(api.createSuccessor).toHaveBeenCalledExactlyOnceWith('a2');
    expect(root.querySelector('button')!.disabled).toBe(true);
    const successor = {...version('a3', 'a', 'a2'), status: 'DRAFT' as const};
    pending.next(successor);
    pending.complete();
    fixture.detectChanges();
    expect(navigate).toHaveBeenCalledWith(['/evidence/versions', 'a3', 'edit']);
    expect(component.working()).toBe(false);
    expect(root.querySelector('button')).toBeNull();
  });

  it('preserves history and permits retry after the server denies successor creation', () => {
    api.createSuccessor.mockReturnValue(throwError(() => ({status: 404})));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const {component, fixture, root} = page();
    component.createSuccessor();
    fixture.detectChanges();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Revise el estado y sus permisos');
    expect(component.versions().map(v => v.id)).toEqual(['a2', 'a1']);
    expect(component.working()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
    expect(notifications.success).not.toHaveBeenCalled();
    component.createSuccessor();
    expect(api.createSuccessor).toHaveBeenCalledTimes(2);
  });

  it('does not navigate to a stale successor after switching evidence', () => {
    const pending = new Subject<EvidenceVersionView>();
    api.createSuccessor.mockReturnValueOnce(pending);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const {component} = page();
    component.createSuccessor();
    params.next(convertToParamMap({versionId: 'b1'}));
    pending.next(version('a3', 'a', 'a2'));
    pending.complete();
    expect(navigate).not.toHaveBeenCalled();
    expect(component.versions().map(v => v.id)).toEqual(['b1']);
    expect(component.working()).toBe(false);
  });
});

function version(id: string, evidenceId: string, predecessorId: string | null = null): EvidenceVersionView {
  return {
    id, evidenceId, predecessorId, revisionNumber: predecessorId ? 2 : 1, status: 'SUBMITTED',
    title: `Evidencia ${evidenceId}`, description: '', provenance: '', coveredFrom: '2026-01-01',
    coveredTo: '2026-12-31', indicatorIds: ['indicator'], createdBy: 'responsible', createdAt: '2026-01-01T00:00:00Z',
    submittedBy: 'responsible', submittedAt: '2026-01-02T00:00:00Z', revision: 0, files: [], externalReferences: []
  };
}
