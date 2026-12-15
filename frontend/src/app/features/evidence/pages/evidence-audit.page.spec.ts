import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {describe, expect, it, vi} from 'vitest';
import {AccessApi} from '../../access/data-access/access-api.service';
import {EvidenceAuditPage} from './evidence-audit.page';

describe('EvidenceAuditPage', () => {
  it('renders the filter and a safe empty state from the real audit query', () => {
    const api = {searchAudit: vi.fn().mockReturnValue(of({items: [], page: 0, size: 50, total: 0}))};
    TestBed.configureTestingModule({
      imports: [EvidenceAuditPage],
      providers: [{provide: AccessApi, useValue: api}]
    });
    const fixture = TestBed.createComponent(EvidenceAuditPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#evidence-audit-version')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No hay eventos de auditoría de evidencias');
    expect(api.searchAudit).toHaveBeenCalledWith(expect.objectContaining({objectType: 'EVIDENCE_VERSION'}));
  });
});
