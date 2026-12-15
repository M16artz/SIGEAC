import {provideZonelessChangeDetection, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {of, Subject} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ModelApi} from '../data-access/model-api.service';
import {EvaluationModel, ModelCareerApplicability, ModelVersion} from '../data-access/model.models';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';
import {AccessSessionService} from '../../access/data-access/access-session.service';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {ModelEditorPage} from './model-editor.page';

describe('ModelEditorPage', () => {
  const api = {
    createModel: vi.fn(), createConfiguredVersion: vi.fn(), replaceConfigured: vi.fn(),
    configuredVersions: vi.fn(), configuredVersion: vi.fn(), applicability: vi.fn(), decideApplicability: vi.fn()
  };
  const notifications = {success: vi.fn(), error: vi.fn()};
  const names = {
    careers: signal([]), loading: signal(false), users: signal([]),
    career: vi.fn(() => 'Carrera'), assignment: vi.fn(() => 'Asignación')
  };
  const session = {identity: signal({id: 'actor', displayName: 'Actor', technical: false, assignments: []})};

  beforeEach(() => {
    vi.clearAllMocks();
    api.createModel.mockReturnValue(of({id: 'model-1', name: 'Modelo', description: '', createdBy: 'actor', createdAt: ''}));
    api.configuredVersions.mockReturnValue(of([]));
    api.configuredVersion.mockReturnValue(of(version()));
    api.createConfiguredVersion.mockReturnValue(of(version({id: 'v-created'})));
    api.replaceConfigured.mockReturnValue(of(version({id: 'v1', revision: 3})));
    api.applicability.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [ModelEditorPage],
      providers: [
        provideZonelessChangeDetection(),
        {provide: ModelApi, useValue: api},
        {provide: AccessSessionService, useValue: session}
      ]
    });
    TestBed.overrideComponent(ModelEditorPage, {set: {providers: [
      {provide: EntityNamesService, useValue: names},
      {provide: NotificationService, useValue: notifications}
    ]}});
  });
  afterEach(() => TestBed.resetTestingModule());

  function page() {
    const fixture = TestBed.createComponent(ModelEditorPage);
    fixture.detectChanges();
    return {fixture, component: fixture.componentInstance};
  }

  it('renders guided hierarchy controls instead of UUID or JSON inputs', () => {
    const {fixture, component} = page();
    component.modelId.set('model-1');
    component.addCriterion();
    const criterion = component.nodes[0];
    criterion.code = 'C-1'; criterion.name = 'Criterio';
    component.addSubcriterion(criterion);
    const subcriterion = criterion.children[0];
    subcriterion.code = 'SC-1'; subcriterion.name = 'Subcriterio';
    component.addIndicatorNode(subcriterion);
    const indicator = subcriterion.children[0];
    indicator.code = 'I-1'; indicator.name = 'Indicador';
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#criterion-code-0')).not.toBeNull();
    expect(root.querySelector('#sub-code-0-0')).not.toBeNull();
    expect(root.querySelector('#ind-code-0-0-0')).not.toBeNull();
    const text = root.textContent ?? '';
    expect(text).not.toContain('JSON');
    expect(text).not.toContain('nodos JSON');
    const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
    const editable = [...root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')];
    expect(editable.some(element => uuid.test(element.value))).toBe(false);
  });

  it('serializes the exact configured DTO and clears calculation fields from manual rules', () => {
    const {component} = page();
    component.modelId.set('model-1');
    component.source = 'Fuente auditada';
    component.nodes = nodes();
    component.configuration = draftConfiguration();
    component.createConfigured();
    expect(api.createConfiguredVersion).toHaveBeenCalledTimes(1);
    const [modelId, draft] = api.createConfiguredVersion.mock.calls[0];
    expect(modelId).toBe('model-1');
    expect(draft.source).toBe('Fuente auditada');
    expect(draft.nodes[0].id).toBe('node-criterion');
    expect(draft.nodes[0].nodeType).toBe('CRITERION');
    expect(draft.configuration.scales[0].id).toBe('scale-1');
    expect(draft.configuration.scales[0].options[0].declaredValue).toBe(1);
    const manual = draft.configuration.rules.find((rule: {id: string}) => rule.id === 'rule-manual');
    expect(manual.scaleId).toBe('scale-1');
    expect(manual.formulaDefinition).toBeNull();
    expect(manual.strategyKey).toBeNull();
    expect(manual.strategyVersion).toBeNull();
    expect(manual.variables).toEqual([]);
    expect(manual.thresholds).toEqual([]);
    const quantitative = draft.configuration.rules.find((rule: {id: string}) => rule.id === 'rule-quantitative');
    expect(quantitative.formulaDefinition).toBe('a + b');
    expect(quantitative.variables[0].code).toBe('VALOR');
    expect(quantitative.thresholds[0]).toEqual({
      ratingOptionId: 'option-1', lowerBound: 0, upperBound: 1, lowerInclusive: true, upperInclusive: true
    });
    const indicator = draft.configuration.indicators[0];
    expect(indicator.nodeId).toBe('node-indicator');
    expect(indicator.sources[0].id).toBe('source-1');
    expect(indicator.sources[0].indicatorNodeId).toBe('node-indicator');
    expect(indicator.normativeReferences[0].verifiedAt).toBe(new Date('2026-01-02T10:00').toISOString());
  });

  it('hydrates an existing draft and replaces it preserving internal identifiers', () => {
    const loaded = version({
      id: 'v1', revision: 2, source: 'Fuente original', criteria: nodes(),
      configuration: draftConfiguration()
    });
    api.configuredVersion.mockReturnValue(of(loaded));
    const {component} = page();
    component.modelId.set('model-1');
    component.loadDraft('v1');
    expect(component.source).toBe('Fuente original');
    expect(component.nodes[0].id).toBe('node-criterion');
    expect(component.configuration.scales[0].id).toBe('scale-1');
    expect(component.configuration.rules[0].id).toBe('rule-manual');
    component.source = 'Fuente actualizada';
    component.createConfigured();
    expect(api.replaceConfigured).toHaveBeenCalledTimes(1);
    const [versionId, revision, draft] = api.replaceConfigured.mock.calls[0];
    expect(versionId).toBe('v1');
    expect(revision).toBe(2);
    expect(draft.source).toBe('Fuente actualizada');
    expect(draft.nodes[0].id).toBe('node-criterion');
    expect(draft.configuration.rules[0].id).toBe('rule-manual');
  });

  it('blocks verified references without issuer and edition before calling the API', () => {
    const {component} = page();
    component.modelId.set('model-1');
    component.source = 'Fuente';
    component.nodes = nodes();
    const config = draftConfiguration();
    config.indicators[0].normativeReferences[0].issuer = '';
    config.indicators[0].normativeReferences[0].edition = '';
    component.configuration = config;
    component.createConfigured();
    expect(api.createConfiguredVersion).not.toHaveBeenCalled();
    expect(component.message()).toContain('emisor y edición');
  });

  it('blocks a manual rule without a scale before calling the API', () => {
    const {component} = page();
    component.modelId.set('model-1');
    component.source = 'Fuente';
    component.nodes = nodes();
    const config = draftConfiguration();
    config.rules[0].scaleId = '';
    component.configuration = config;
    component.createConfigured();
    expect(api.createConfiguredVersion).not.toHaveBeenCalled();
    expect(component.message()).toContain('escala existente');
  });

  for (const outcome of ['success', 'error'] as const) {
    it(`blocks duplicate model creation and releases the form after ${outcome}`, () => {
      const pending = new Subject<EvaluationModel>();
      api.createModel.mockReturnValueOnce(pending);
      const {component, fixture} = page();
      component.name = 'Modelo sintético';
      component.description = 'Descripción conservada';
      component.createModel();
      component.createModel();
      fixture.detectChanges();
      const button = fixture.nativeElement.querySelector('form button') as HTMLButtonElement;
      expect(api.createModel).toHaveBeenCalledTimes(1);
      expect(button.disabled).toBe(true);
      if (outcome === 'error') pending.error(new Error('Network error'));
      else {
        pending.next({id: 'model-1', name: component.name, description: component.description, createdBy: 'actor', createdAt: ''});
        pending.complete();
      }
      fixture.detectChanges();
      expect(button.disabled).toBe(false);
      expect(component.name).toBe('Modelo sintético');
      expect(component.description).toBe('Descripción conservada');
      component.createModel();
      expect(api.createModel).toHaveBeenCalledTimes(2);
    });

    for (const editing of [false, true]) {
      it(`blocks duplicate draft ${editing ? 'updates' : 'creation'} and releases after ${outcome}`, () => {
        const pending = new Subject<ModelVersion>();
        const request = editing ? api.replaceConfigured : api.createConfiguredVersion;
        request.mockReturnValueOnce(pending);
        const {component, fixture} = page();
        component.modelId.set('model-1');
        component.source = 'Fuente conservada';
        component.nodes = nodes();
        component.configuration = draftConfiguration();
        if (editing) component.editingVersion.set(version());
        const configuration = JSON.stringify(component.configuration);
        component.createConfigured();
        component.createConfigured();
        fixture.detectChanges();
        const button = fixture.nativeElement.querySelectorAll('form')[1].querySelector('button[type="submit"]') as HTMLButtonElement;
        expect(request).toHaveBeenCalledTimes(1);
        expect(button.disabled).toBe(true);
        if (outcome === 'error') pending.error(new Error('Network error'));
        else { pending.next(version()); pending.complete(); }
        fixture.detectChanges();
        expect(button.disabled).toBe(false);
        expect(component.source).toBe('Fuente conservada');
        expect(JSON.stringify(component.configuration)).toBe(configuration);
        component.createConfigured();
        expect(api.createConfiguredVersion.mock.calls.length + api.replaceConfigured.mock.calls.length).toBe(2);
      });
    }

    it(`blocks duplicate applicability decisions and releases after ${outcome}`, () => {
      const pending = new Subject<ModelCareerApplicability>();
      api.decideApplicability.mockReturnValueOnce(pending).mockReturnValue(of());
      const {component, fixture} = page();
      const published = version({status: 'PUBLISHED'});
      component.version.set(published);
      component.careerId = 'career-1';
      component.decisionReason = 'Fundamento conservado';
      component.decide(published);
      component.decide(published);
      fixture.detectChanges();
      const button = fixture.nativeElement.querySelector('#career-id').closest('form').querySelector('button[type="submit"]') as HTMLButtonElement;
      expect(api.decideApplicability).toHaveBeenCalledTimes(1);
      expect(button.disabled).toBe(true);
      if (outcome === 'error') pending.error(new Error('Network error'));
      else {
        pending.next({
          id: 'decision-1', modelVersionId: published.id, careerId: 'career-1', status: 'APPLICABLE',
          validFrom: component.validFrom, revision: 1, decidedBy: 'actor', decidedAt: '2026-01-01T00:00:00Z',
          provenance: {authorityFunction: component.authorityFunction, legalBasis: component.legalBasis,
            documentReference: component.decisionDocument, reason: component.decisionReason}
        });
        pending.complete();
        expect(component.applicability()).toHaveLength(1);
      }
      fixture.detectChanges();
      expect(button.disabled).toBe(false);
      expect(component.careerId).toBe('career-1');
      expect(component.decisionReason).toBe('Fundamento conservado');
      component.decide(published);
      expect(api.decideApplicability).toHaveBeenCalledTimes(2);
    });
  }
});

function version(overrides: Partial<ModelVersion> = {}): ModelVersion {
  return {
    id: 'v1', modelId: 'model-1', versionNumber: 1, status: 'DRAFT', source: 'Fuente',
    authorId: 'actor', revision: 1, createdAt: '2026-01-01T00:00:00Z', ...overrides
  };
}

function nodes() {
  return [{
    id: 'node-criterion', code: 'C-1', name: 'Criterio', description: '', position: 1,
    nodeType: 'CRITERION' as const, children: [{
      id: 'node-indicator', code: 'I-1', name: 'Indicador', description: '', position: 1,
      nodeType: 'INDICATOR' as const, children: []
    }]
  }];
}

function draftConfiguration() {
  return {
    scales: [{
      id: 'scale-1', code: 'ESC', name: 'Escala', options: [
        {id: 'option-1', code: 'SI', label: 'Sí', position: 1, declaredValue: 1}
      ]
    }],
    rules: [{
      id: 'rule-manual', indicatorNodeId: 'node-indicator', ruleType: 'MANUAL_QUALITATIVE' as const,
      methodDefinition: 'Revisión documental', formulaDefinition: 'stale', strategyKey: 'stale',
      strategyVersion: '1', scaleId: 'scale-1',
      variables: [{code: 'STALE', name: 'Obsoleta', unit: 'u', dataType: 'DECIMAL' as const, required: true, validationDefinition: 'dato'}],
      thresholds: [{ratingOptionId: 'option-1', lowerBound: 0, upperBound: 1, lowerInclusive: true, upperInclusive: true}],
      missingDataPolicy: 'EXCLUDE', status: 'DRAFT' as const
    }, {
      id: 'rule-quantitative', indicatorNodeId: 'node-indicator', ruleType: 'QUANTITATIVE' as const,
      methodDefinition: 'Cálculo', formulaDefinition: 'a + b', strategyKey: 'sum', strategyVersion: '1',
      scaleId: 'scale-1',
      variables: [{code: 'VALOR', name: 'Valor', unit: 'u', dataType: 'DECIMAL' as const, required: true, validationDefinition: '0..1'}],
      thresholds: [{ratingOptionId: 'option-1', lowerBound: 0, upperBound: 1, lowerInclusive: true, upperInclusive: true}],
      missingDataPolicy: 'EXCLUDE', status: 'VALIDATED' as const
    }],
    indicators: [{
      nodeId: 'node-indicator', nature: 'QUALITATIVE' as const, standardText: 'Estándar',
      fundamentalElements: ['Elemento'], evaluationPeriodDefinition: 'Ciclo 2026',
      ratingScaleId: 'scale-1', valuationRuleId: 'rule-manual',
      sources: [{
        id: 'source-1', indicatorNodeId: 'node-indicator', code: 'F-1', sourceType: 'FILE' as const,
        name: 'Fuente', description: 'Descripción', required: true, cardinalityMin: 1,
        cardinalityMax: 2, periodRule: 'Anual', ordinal: 1
      }],
      normativeReferences: [{
        id: 'reference-1', title: 'Norma', issuer: 'Emisor', edition: '2026',
        documentReference: 'DOC-1', documentSha256: 'a'.repeat(64), pages: '1', disposition: 'Aceptada',
        verificationStatus: 'VERIFIED' as const, verifiedBy: 'user-1', verifiedAt: '2026-01-02T10:00'
      }]
    }]
  };
}
