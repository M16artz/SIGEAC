import {provideZonelessChangeDetection, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {of, throwError} from 'rxjs';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {ProcessApi} from '../../processes/data-access/process-api.service';
import {ReportApi} from '../data-access/report-api.service';
import {ReportWorkflowPage} from './report-workflow.page';
import {ModelApi} from '../../models/data-access/model-api.service';
import {ModelVersion} from '../../models/data-access/model.models';
import {AccessSessionService} from '../../access/data-access/access-session.service';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';

describe('ReportWorkflowPage', () => {
  const finding = {
    id: 'finding', revision: 1, createdAt: '2026-10-01T00:00:00Z', createdBy: 'coord',
    data: {type: 'WEAKNESS' as const, title: 'Matrícula tardía', description: 'Descripción sustentada del hallazgo', indicatorIds: ['ind']}
  };
  const version = {
    id: 'version', revision: 0, createdAt: '2026-10-05T00:00:00Z', createdBy: 'coord',
    data: {kind: 'PRELIMINARY' as const, consolidationId: 'consolidation', templateReference: 'Plantilla', templateValidated: true, content: 'Contenido', predecessorVersionId: null},
    state: 'PRELIMINARY', socializations: [], observations: [], replies: [], decisions: []
  };
  const evaluationModel: ModelVersion = {
    id: 'mv-1', modelId: 'model-1', versionNumber: 1, status: 'PUBLISHED', source: 'Fuente',
    authorId: 'author', revision: 1, createdAt: '2026-01-01T00:00:00Z',
    criteria: [{id: 'indicator-node', code: 'I-1', name: 'Indicador del modelo', description: '', position: 1, nodeType: 'INDICATOR', children: []}],
    configuration: {
      scales: [], indicators: [],
      rules: [{
        id: 'rule-validated', indicatorNodeId: 'indicator-node', ruleType: 'QUANTITATIVE',
        methodDefinition: 'Promedio ponderado', variables: [], thresholds: [],
        missingDataPolicy: 'EXCLUDE', status: 'VALIDATED'
      }, {
        id: 'rule-draft', indicatorNodeId: 'indicator-node', ruleType: 'QUANTITATIVE',
        methodDefinition: 'Regla en borrador', variables: [], thresholds: [],
        missingDataPolicy: 'EXCLUDE', status: 'DRAFT'
      }]
    }
  };
  const api = {
    findings: vi.fn(), versions: vi.fn(), registerFinding: vi.fn(), consolidate: vi.fn(),
    issueVersion: vi.fn(), version: vi.fn(), socialize: vi.fn(), observe: vi.fn(), reply: vi.fn(), decide: vi.fn()
  };
  const models = {configuredVersion: vi.fn()};
  const names = {
    career: vi.fn(() => 'Ingeniería'), assignment: vi.fn(() => 'Director de carrera (Ingeniería)')
  };
  const session = {
    identity: signal({
      id: 'actor', displayName: 'Actor', technical: false,
      assignments: [{
        id: 'assignment-1', roleCode: 'CAREER_DIRECTOR', roleName: 'Director de carrera',
        careerId: 'career-1', processId: null, indicatorId: null, validFrom: '2026-01-01', validTo: '2026-12-31'
      }]
    })
  };
  const process = {
    id: 'proc-1', careerId: 'career-1', code: 'SI', name: 'Ingeniería', indicators: [],
    modelVersionId: 'mv-1', modelVersionNumber: 1, state: 'ACTIVE', revision: 0,
    periodStart: '2026-01-01', periodEnd: '2026-12-31'
  };

  beforeEach(() => {
    vi.clearAllMocks();
    api.findings.mockReturnValue(of({items: [finding], page: 0, size: 100, totalElements: 1}));
    api.versions.mockReturnValue(of({items: [version], page: 0, size: 100, totalElements: 1}));
    api.registerFinding.mockReturnValue(of(finding));
    api.consolidate.mockReturnValue(of({id: 'c1', revision: 1, createdAt: '', createdBy: null, data: {findingIds: ['finding'], aggregationRuleId: null, reason: 'razón'}}));
    api.issueVersion.mockReturnValue(of(version));
    api.version.mockReturnValue(of(version));
    api.socialize.mockReturnValue(of({id: 's1', revision: 1, createdAt: '', createdBy: null, data: {occurredAt: '', participantAssignmentIds: ['assignment-1'], recordReference: 'ref'}}));
    api.observe.mockReturnValue(of({id: 'o1', revision: 1, createdAt: '', createdBy: null, data: {sectionReference: 'Cap', text: 'Texto'}}));
    api.reply.mockReturnValue(of({id: 'r1', revision: 2, createdAt: '', createdBy: null, data: {response: 'Respuesta', correctedVersionId: null}}));
    api.decide.mockReturnValue(of({id: 'd1', revision: 3, createdAt: '', createdBy: null, data: {decision: 'APPROVED', provenance: {decidedBy: null, authorityAssignmentId: 'asg', legalBasis: 'REA', documentReference: 'Doc 1', reason: 'Justificación sustentada', decidedAt: ''}}}));
    models.configuredVersion.mockReturnValue(of(evaluationModel));
    TestBed.configureTestingModule({imports: [ReportWorkflowPage], providers: [
      provideZonelessChangeDetection(),
      {provide: ReportApi, useValue: api},
      {provide: ProcessApi, useValue: {list: () => of([process])}},
      {provide: ModelApi, useValue: models},
      {provide: AccessSessionService, useValue: session},
      {provide: EntityNamesService, useValue: names}
    ]});
  });
  function page() {
    const fixture = TestBed.createComponent(ReportWorkflowPage);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.selectProcess('proc-1'); fixture.detectChanges();
    return {fixture, component};
  }
  it('shows the immutability notice, the finding register and the empty consolidation hint', () => {
    const {fixture} = page();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('no constituye acreditación');
    expect(text).toContain('Matrícula tardía');
    expect(text).toContain('Registre y consolide hallazgos antes de emitir versiones del informe.');
  });
  it('loads only validated aggregation rules from the process model', () => {
    const {component} = page();
    expect(models.configuredVersion).toHaveBeenCalledWith('mv-1');
    expect(component.validatedRules().map(rule => rule.id)).toEqual(['rule-validated']);
    expect(component.rulesError()).toBe('');
  });
  it('keeps consolidation available when validated rules cannot be loaded', () => {
    models.configuredVersion.mockReturnValue(throwError(() => new Error('unavailable')));
    const {component} = page();
    expect(component.validatedRules()).toEqual([]);
    expect(component.rulesError()).toContain('puede consolidar sin regla');
    component.toggleFinding('finding'); component.consolidationReason = 'Se agrupan por soporte común de indicador';
    component.consolidate();
    expect(api.consolidate).toHaveBeenCalledWith('proc-1', 0, {
      findingIds: ['finding'], aggregationRuleId: null, reason: 'Se agrupan por soporte común de indicador'
    });
  });
  it('registers a finding with indicator supports and reloads findings', () => {
    const {component} = page();
    component.findingType = 'STRENGTH'; component.findingTitle = 'Plan de estudios actualizado';
    component.findingDescription = 'Descripción sustentada del hallazgo'; component.toggleSupport('ind');
    component.registerFinding();
    expect(api.registerFinding).toHaveBeenCalledWith('proc-1', {
      type: 'STRENGTH', title: 'Plan de estudios actualizado',
      description: 'Descripción sustentada del hallazgo', indicatorIds: ['ind']
    });
    expect(component.message()).toContain('Hallazgo registrado');
    expect(component.findingSupports()).toEqual([]);
  });
  it('does not register a finding without supports', () => {
    const {component} = page();
    component.findingType = 'STRENGTH'; component.findingTitle = 'Plan de estudios actualizado';
    component.findingDescription = 'Descripción sustentada del hallazgo';
    component.registerFinding();
    expect(api.registerFinding).not.toHaveBeenCalled();
  });
  it('consolidates selected findings with the exact validated rule and updates the chain revision', () => {
    const {component} = page();
    component.toggleFinding('finding'); component.expectedConsolidation = '0';
    component.consolidationReason = 'Se agrupan por soporte común de indicador';
    component.aggregationRuleId = 'rule-validated';
    component.consolidate();
    expect(api.consolidate).toHaveBeenCalledWith('proc-1', 0, {
      findingIds: ['finding'], aggregationRuleId: 'rule-validated', reason: 'Se agrupan por soporte común de indicador'
    });
    expect(component.consolidationId()).toBe('c1');
    expect(component.expectedConsolidation).toBe('1');
  });
  it('issues a preliminary version chained to the latest consolidation', () => {
    const {component} = page();
    component.toggleFinding('finding'); component.consolidationReason = 'Se agrupan por soporte común de indicador';
    component.consolidate();
    component.templateReference = 'Plantilla oficial'; component.issueContent = 'Contenido sustentado del informe preliminar';
    component.issue('PRELIMINARY');
    expect(api.issueVersion).toHaveBeenCalledWith('proc-1', 0, {
      kind: 'PRELIMINARY', consolidationId: 'c1', templateReference: 'Plantilla oficial',
      templateValidated: true, content: 'Contenido sustentado del informe preliminar', predecessorVersionId: null
    });
  });
  it('loads the version detail with its events and processing revision', () => {
    const {component} = page();
    component.viewDetail(version);
    expect(api.version).toHaveBeenCalledWith('version');
    expect(component.selectedRevision()).toBe(0);
    expect(component.socializations()).toEqual([]);
    expect(component.message()).toContain('Preliminar');
    expect(component.message()).not.toContain('PRELIMINARY');
  });
  it('registers socialization with selected assignment identifiers instead of a comma list', () => {
    const {fixture, component} = page();
    component.viewDetail(version); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#social-assignments')).toBeNull();
    expect(root.querySelectorAll('fieldset input[type="checkbox"]').length).toBeGreaterThan(0);
    component.socializationAt = '2026-10-06T10:00';
    component.socializationRecord = 'Acta formal';
    component.toggleParticipant('assignment-1');
    component.toggleParticipant('assignment-2');
    component.toggleParticipant('assignment-2');
    component.socialize();
    expect(api.socialize).toHaveBeenCalledWith('version', 0, {
      occurredAt: new Date('2026-10-06T10:00').toISOString(),
      participantAssignmentIds: ['assignment-1'], recordReference: 'Acta formal'
    });
  });
  it('offers only emitted correction versions and sends the exact identifier', () => {
    const {component} = page();
    component.viewDetail(version);
    component.observations.set([{
      id: 'observation-1', versionId: 'version', sectionReference: 'Capítulo', text: 'Texto observado',
      createdBy: 'reviewer', createdAt: '2026-10-03T00:00:00Z'
    }]);
    const older = {...version, id: 'older', createdAt: '2026-10-01T00:00:00Z'};
    const newer = {...version, id: 'newer', createdAt: '2026-10-06T00:00:00Z'};
    component.versions.set([older, version, newer]);
    component.selectReplyObservation('observation-1');
    expect(component.correctionVersions().map(item => item.id)).toEqual(['version', 'newer']);
    component.replyCorrectionId = 'newer';
    component.replyText = 'Respuesta oficial sustentada';
    component.reply();
    expect(api.reply).toHaveBeenCalledWith('observation-1', 0, {
      response: 'Respuesta oficial sustentada', correctedVersionId: 'newer'
    });
  });
  it('shows readable decision labels and only the session assignments for the process career', () => {
    const {fixture, component} = page();
    component.viewDetail(version); fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const options = [...root.querySelectorAll<HTMLOptionElement>('#decision-value option')].map(option => option.textContent?.trim());
    expect(options).toContain('Aprobado');
    expect(options).toContain('Devuelto');
    expect(options).not.toContain('APPROVED');
    expect(root.querySelector('#decision-assignment')?.textContent).toContain('Director de carrera');
    expect(component.decisionAssignments().map(assignment => assignment.id)).toEqual(['assignment-1']);
  });
  it('filters replies for their observation', () => {
    const {component} = page();
    component.replies.set([{id: 'r1', observationId: 'o1', response: 'Respuesta', correctedVersionId: 'v2', recordedBy: null, recordedAt: ''}]);
    expect(component.repliesFor('o1').length).toBe(1);
    expect(component.repliesFor('o2').length).toBe(0);
  });
  it('requires an authority assignment, legal basis and reasoned motivation to decide', () => {
    const {component} = page();
    component.viewDetail(version); component.decisionValue = 'APPROVED';
    component.decide();
    expect(api.decide).not.toHaveBeenCalled();
    component.decisionAssignmentId = 'asg'; component.decisionLegalBasis = 'REA';
    component.decisionDocumentReference = 'Doc 1'; component.decisionReason = 'Justificación sustentada de la decisión';
    component.decide();
    expect(api.decide).toHaveBeenCalledWith('version', 0, {
      decision: 'APPROVED', provenance: {
        authorityAssignmentId: 'asg', legalBasis: 'REA', documentReference: 'Doc 1', reason: 'Justificación sustentada de la decisión'
      }
    });
  });
});
