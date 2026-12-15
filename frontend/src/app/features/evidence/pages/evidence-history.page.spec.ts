import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {of} from 'rxjs';
import {describe, expect, it, vi} from 'vitest';
import {EvidenceApi} from '../data-access/evidence-api.service';
import {EvidenceHistoryPage} from './evidence-history.page';

describe('EvidenceHistoryPage', () => {
  it('shows the successor action and the version chain from the API', () => {
    const version = {
      id: 'v1', evidenceId: 'e1', revisionNumber: 1, predecessorId: null, status: 'SUBMITTED',
      title: 'Evidencia sintética', description: '', provenance: '', coveredFrom: '2026-01-01',
      coveredTo: '2026-12-31', indicatorIds: [], createdBy: 'u1', createdAt: '2026-01-01T00:00:00Z',
      submittedBy: 'u1', submittedAt: '2026-01-02T00:00:00Z', revision: 0, files: [], externalReferences: []
    };
    const api = {getVersion: vi.fn().mockReturnValue(of({body: version, etag: '"1"'}))};
    TestBed.configureTestingModule({
      imports: [EvidenceHistoryPage],
      providers: [
        provideRouter([]),
        {provide: EvidenceApi, useValue: api},
        {provide: ActivatedRoute, useValue: {snapshot: {paramMap: convertToParamMap({versionId: 'v1'})}}}
      ]
    });
    const fixture = TestBed.createComponent(EvidenceHistoryPage);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.textContent).toContain('Crear sucesora');
    expect(fixture.nativeElement.querySelectorAll('ol li').length).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('Versión 1');
  });
});
