import {ChangeDetectionStrategy,Component,inject,signal} from '@angular/core';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {FormsModule} from '@angular/forms';
import {ModelApi} from '../data-access/model-api.service';
import {
  ApplicabilityInput,IndicatorDefinition,ModelCareerApplicability,ModelConfiguration,ModelNode,ModelVersion,
  NormativeReference,RequiredSource,ValuationRule,ValuationVariable,VerificationStatus
} from '../data-access/model.models';
import {PublicationPanel} from '../ui/publication-panel.component';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {displayLabel} from '../../../shared/labels/display-labels';
import {environment} from '../../../../environments/environment';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';
import {PersonPickerComponent} from '../../../shared/labels/person-picker.component';
import {finalize} from 'rxjs';

type NodeType = NonNullable<ModelNode['nodeType']>;
type SourceType = RequiredSource['sourceType'];
type IndicatorNature = IndicatorDefinition['nature'];
type RuleType = ValuationRule['ruleType'];
type RuleStatus = ValuationRule['status'];

interface NodeDraft {
  id: string;
  code: string;
  name: string;
  description: string;
  position: number;
  nodeType: NodeType;
  children: NodeDraft[];
}

interface ScaleOptionDraft {
  id: string;
  code: string;
  label: string;
  position: number;
  declaredValue: number | null;
}

interface ScaleDraft {
  id: string;
  code: string;
  name: string;
  options: ScaleOptionDraft[];
}

interface SourceDraft {
  id: string;
  indicatorNodeId: string;
  code: string;
  sourceType: SourceType;
  name: string;
  description: string;
  required: boolean;
  cardinalityMin: number;
  cardinalityMax: number | null;
  periodRule: string;
  ordinal: number;
}

interface ReferenceDraft {
  id: string;
  title: string;
  issuer: string;
  edition: string;
  documentReference: string;
  documentSha256: string;
  pages: string;
  disposition: string;
  verificationStatus: VerificationStatus;
  verifiedBy: string;
  verifiedAt: string;
}

interface IndicatorDraft {
  nodeId: string;
  nature: IndicatorNature;
  standardText: string;
  fundamentalElements: string[];
  evaluationPeriodDefinition: string;
  ratingScaleId: string;
  valuationRuleId: string;
  sources: SourceDraft[];
  normativeReferences: ReferenceDraft[];
}

interface VariableDraft {
  code: string;
  name: string;
  unit: string;
  dataType: ValuationVariable['dataType'];
  required: boolean;
  validationDefinition: string;
}

interface ThresholdDraft {
  ratingOptionId: string;
  lowerBound: number | null;
  upperBound: number | null;
  lowerInclusive: boolean;
  upperInclusive: boolean;
}

interface RuleDraft {
  id: string;
  indicatorNodeId: string;
  ruleType: RuleType;
  methodDefinition: string;
  formulaDefinition: string;
  strategyKey: string;
  strategyVersion: string;
  scaleId: string;
  variables: VariableDraft[];
  thresholds: ThresholdDraft[];
  missingDataPolicy: string;
  status: RuleStatus;
}

interface ConfigurationDraft {
  indicators: IndicatorDraft[];
  scales: ScaleDraft[];
  rules: RuleDraft[];
}

@Component({
 selector:'sec-model-editor',standalone:true,providers:[EntityNamesService],imports:[FormsModule,PublicationPanel,DisplayLabelPipe,PersonPickerComponent],changeDetection:ChangeDetectionStrategy.OnPush,
 template:`<div class="sigeac-page">
 <header class="sigeac-page-header">
 <span class="sigeac-badge">Modelos</span>
 <h2>Modelo de evaluación versionado</h2>
  <p>Configure la jerarquía, las fuentes y las reglas del modelo de evaluación.</p>
 </header>
 <section class="sigeac-page-body">
 <form (ngSubmit)="createModel()" class="sigeac-form-layout" [attr.aria-busy]="creatingModel()"><div class="sigeac-form-grid">
  <div class="sigeac-form-field"><label for="model-name">Nombre</label><input id="model-name" [(ngModel)]="name" name="name" required maxlength="200"></div>
  <div class="sigeac-form-field sigeac-form-wide"><label for="model-description">Descripción</label><textarea id="model-description" [(ngModel)]="description" name="description"></textarea></div>
  <div class="sigeac-form-actions"><button type="submit" [disabled]="creatingModel()">{{ creatingModel() ? 'Creando modelo…' : 'Crear modelo' }}</button></div>
 </div>
 </form>
 @if(modelId()){
 <section aria-labelledby="draft-title">
  <h3 id="draft-title">Borradores configurables</h3>
  <div class="sigeac-form-field"><label for="draft-version">Borrador existente</label>
   <select id="draft-version" [ngModel]="selectedDraftId" (ngModelChange)="loadDraft($event)">
    <option value="">Nuevo borrador</option>
    @for (draft of drafts(); track draft.id) {
      <option [value]="draft.id">v{{draft.versionNumber}} · revisión {{draft.revision}}</option>
    }
   </select>
   @if (draftsLoading()) { <p role="status">Consultando borradores del modelo…</p> }
   @if (draftsError()) { <p role="alert">{{draftsError()}}</p> }
   @if (!draftsLoading() && !draftsError() && drafts().length === 0) {
     <p>No hay borradores configurables; complete el formulario para crear el primero.</p>
   }
   @if (editingVersion(); as editing) {
     <p>Editando el borrador v{{editing.versionNumber}} · revisión {{editing.revision}}.
       Al guardar se conservan los identificadores internos hidratados.</p>
   }
  </div>
 </section>
 <form (ngSubmit)="createConfigured()" class="sigeac-form-layout" [attr.aria-busy]="savingConfigured()"><div class="sigeac-form-grid">
  <h3>Versión en borrador completa</h3>
  <p>La estructura se completa con controles guiados. Los identificadores internos y los
    vínculos entre nodos, escalas, reglas y fuentes se generan automáticamente.</p>
  <div class="sigeac-form-field sigeac-form-wide"><label for="source">Fuente</label><textarea id="source" [(ngModel)]="source" name="source" required maxlength="2000"></textarea></div>

  <fieldset>
   <legend>Jerarquía de nodos</legend>
   <p>Registre criterios, subcriterios e indicadores. El tipo de cada nodo se deriva de su nivel.</p>
   @for (criterion of nodes; track criterion.id; let ci = $index) {
    <div class="sigeac-form-field">
     <h4>Criterio {{ci + 1}}</h4>
     <label [for]="'criterion-code-' + ci">Código</label>
     <input [id]="'criterion-code-' + ci" [(ngModel)]="criterion.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
     <label [for]="'criterion-name-' + ci">Nombre</label>
     <input [id]="'criterion-name-' + ci" [(ngModel)]="criterion.name" [ngModelOptions]="{standalone: true}" required maxlength="300">
     <label [for]="'criterion-description-' + ci">Descripción</label>
     <textarea [id]="'criterion-description-' + ci" [(ngModel)]="criterion.description" [ngModelOptions]="{standalone: true}" maxlength="4000"></textarea>
     <label [for]="'criterion-position-' + ci">Posición</label>
     <input [id]="'criterion-position-' + ci" type="number" min="1" [(ngModel)]="criterion.position" [ngModelOptions]="{standalone: true}" required>
     <div class="sigeac-form-actions"><button type="button" (click)="removeCriterion(ci)">Quitar criterio</button></div>
    </div>
    <fieldset>
     <legend>Subcriterios</legend>
     @for (subcriterion of criterion.children; track subcriterion.id; let si = $index) {
      <div class="sigeac-form-field">
       <h4>Subcriterio {{ci + 1}}.{{si + 1}}</h4>
       <label [for]="'sub-code-' + ci + '-' + si">Código</label>
       <input [id]="'sub-code-' + ci + '-' + si" [(ngModel)]="subcriterion.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
       <label [for]="'sub-name-' + ci + '-' + si">Nombre</label>
       <input [id]="'sub-name-' + ci + '-' + si" [(ngModel)]="subcriterion.name" [ngModelOptions]="{standalone: true}" required maxlength="300">
       <label [for]="'sub-description-' + ci + '-' + si">Descripción</label>
       <textarea [id]="'sub-description-' + ci + '-' + si" [(ngModel)]="subcriterion.description" [ngModelOptions]="{standalone: true}" maxlength="4000"></textarea>
       <label [for]="'sub-position-' + ci + '-' + si">Posición</label>
       <input [id]="'sub-position-' + ci + '-' + si" type="number" min="1" [(ngModel)]="subcriterion.position" [ngModelOptions]="{standalone: true}" required>
       <div class="sigeac-form-actions"><button type="button" (click)="removeSubcriterion(criterion, si)">Quitar subcriterio</button></div>
      </div>
      <fieldset>
       <legend>Indicadores</legend>
       @for (indicator of subcriterion.children; track indicator.id; let ii = $index) {
        <div class="sigeac-form-field">
         <h4>Indicador {{ci + 1}}.{{si + 1}}.{{ii + 1}}</h4>
         <label [for]="'ind-code-' + ci + '-' + si + '-' + ii">Código</label>
         <input [id]="'ind-code-' + ci + '-' + si + '-' + ii" [(ngModel)]="indicator.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
         <label [for]="'ind-name-' + ci + '-' + si + '-' + ii">Nombre</label>
         <input [id]="'ind-name-' + ci + '-' + si + '-' + ii" [(ngModel)]="indicator.name" [ngModelOptions]="{standalone: true}" required maxlength="300">
         <label [for]="'ind-description-' + ci + '-' + si + '-' + ii">Descripción</label>
         <textarea [id]="'ind-description-' + ci + '-' + si + '-' + ii" [(ngModel)]="indicator.description" [ngModelOptions]="{standalone: true}" maxlength="4000"></textarea>
         <label [for]="'ind-position-' + ci + '-' + si + '-' + ii">Posición</label>
         <input [id]="'ind-position-' + ci + '-' + si + '-' + ii" type="number" min="1" [(ngModel)]="indicator.position" [ngModelOptions]="{standalone: true}" required>
         <div class="sigeac-form-actions"><button type="button" (click)="removeIndicatorNode(subcriterion, ii)">Quitar indicador</button></div>
        </div>
       }
       <button type="button" (click)="addIndicatorNode(subcriterion)">Agregar indicador</button>
      </fieldset>
     }
     <button type="button" (click)="addSubcriterion(criterion)">Agregar subcriterio</button>
    </fieldset>
   }
   <button type="button" (click)="addCriterion()">Agregar criterio</button>
  </fieldset>

  <fieldset>
   <legend>Escalas de valoración</legend>
   @for (scale of configuration.scales; track scale.id; let si = $index) {
    <div class="sigeac-form-field">
     <h4>Escala {{si + 1}}</h4>
     <label [for]="'scale-code-' + si">Código</label>
     <input [id]="'scale-code-' + si" [(ngModel)]="scale.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
     <label [for]="'scale-name-' + si">Nombre</label>
     <input [id]="'scale-name-' + si" [(ngModel)]="scale.name" [ngModelOptions]="{standalone: true}" required maxlength="300">
     <div class="sigeac-form-actions"><button type="button" (click)="removeScale(si)">Quitar escala</button></div>
    </div>
    <fieldset>
     <legend>Opciones de la escala</legend>
     @for (option of scale.options; track option.id; let oi = $index) {
      <div class="sigeac-form-field">
       <label [for]="'scale-option-code-' + si + '-' + oi">Código</label>
       <input [id]="'scale-option-code-' + si + '-' + oi" [(ngModel)]="option.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
       <label [for]="'scale-option-label-' + si + '-' + oi">Etiqueta</label>
       <input [id]="'scale-option-label-' + si + '-' + oi" [(ngModel)]="option.label" [ngModelOptions]="{standalone: true}" required maxlength="200">
       <label [for]="'scale-option-position-' + si + '-' + oi">Posición</label>
       <input [id]="'scale-option-position-' + si + '-' + oi" type="number" min="1" [(ngModel)]="option.position" [ngModelOptions]="{standalone: true}" required>
       <label [for]="'scale-option-value-' + si + '-' + oi">Valor declarado <span class="sigeac-optional">Opcional</span></label>
       <input [id]="'scale-option-value-' + si + '-' + oi" type="number" [(ngModel)]="option.declaredValue" [ngModelOptions]="{standalone: true}">
       <div class="sigeac-form-actions"><button type="button" (click)="removeScaleOption(scale, oi)">Quitar opción</button></div>
      </div>
     }
     <button type="button" (click)="addScaleOption(scale)">Agregar opción</button>
    </fieldset>
   }
   <button type="button" (click)="addScale()">Agregar escala</button>
  </fieldset>

  <fieldset>
   <legend>Reglas de valoración</legend>
   @for (rule of configuration.rules; track rule.id; let ri = $index) {
    <div class="sigeac-form-field">
     <h4>Regla {{ri + 1}}</h4>
     <label [for]="'rule-indicator-' + ri">Indicador</label>
     <select [id]="'rule-indicator-' + ri" [(ngModel)]="rule.indicatorNodeId" [ngModelOptions]="{standalone: true}" required>
      <option value="">Seleccione un indicador</option>
      @for (node of indicatorNodes(); track node.id) { <option [value]="node.id">{{nodeLabel(node)}}</option> }
     </select>
     <label [for]="'rule-type-' + ri">Tipo</label>
     <select [id]="'rule-type-' + ri" [ngModel]="rule.ruleType" (ngModelChange)="changeRuleType(rule, $event)" [ngModelOptions]="{standalone: true}" required>
      <option value="MANUAL_QUALITATIVE">{{'MANUAL_QUALITATIVE' | displayLabel}}</option>
      <option value="QUANTITATIVE">{{'QUANTITATIVE' | displayLabel}}</option>
     </select>
     <label [for]="'rule-method-' + ri">Método de valoración</label>
     <textarea [id]="'rule-method-' + ri" [(ngModel)]="rule.methodDefinition" [ngModelOptions]="{standalone: true}" required maxlength="20000"></textarea>
     @if (rule.ruleType === 'MANUAL_QUALITATIVE') {
      <label [for]="'rule-scale-' + ri">Escala</label>
      <select [id]="'rule-scale-' + ri" [ngModel]="rule.scaleId" (ngModelChange)="changeRuleScale(rule, $event)" [ngModelOptions]="{standalone: true}" required>
       <option value="">Seleccione una escala</option>
       @for (scale of configuration.scales; track scale.id) { <option [value]="scale.id">{{scale.code}} · {{scale.name}}</option> }
      </select>
      <p>Una regla cualitativa manual exige escala y no admite fórmula, estrategia, variables ni umbrales.</p>
     } @else {
      <label [for]="'rule-formula-' + ri">Fórmula <span class="sigeac-optional">Opcional</span></label>
      <input [id]="'rule-formula-' + ri" [(ngModel)]="rule.formulaDefinition" [ngModelOptions]="{standalone: true}" maxlength="20000">
      <label [for]="'rule-strategy-' + ri">Clave de estrategia <span class="sigeac-optional">Opcional</span></label>
      <input [id]="'rule-strategy-' + ri" [(ngModel)]="rule.strategyKey" [ngModelOptions]="{standalone: true}" maxlength="200">
      <label [for]="'rule-strategy-version-' + ri">Versión de estrategia <span class="sigeac-optional">Opcional</span></label>
      <input [id]="'rule-strategy-version-' + ri" [(ngModel)]="rule.strategyVersion" [ngModelOptions]="{standalone: true}" maxlength="100">
      <label [for]="'rule-scale-' + ri">Escala <span class="sigeac-optional">Opcional</span></label>
      <select [id]="'rule-scale-' + ri" [ngModel]="rule.scaleId" (ngModelChange)="changeRuleScale(rule, $event)" [ngModelOptions]="{standalone: true}">
       <option value="">Sin escala</option>
       @for (scale of configuration.scales; track scale.id) { <option [value]="scale.id">{{scale.code}} · {{scale.name}}</option> }
      </select>
     }
     <label [for]="'rule-missing-' + ri">Política de datos faltantes</label>
     <input [id]="'rule-missing-' + ri" [(ngModel)]="rule.missingDataPolicy" [ngModelOptions]="{standalone: true}" required maxlength="4000" placeholder="EXCLUDE">
     <label [for]="'rule-status-' + ri">Estado</label>
     <select [id]="'rule-status-' + ri" [(ngModel)]="rule.status" [ngModelOptions]="{standalone: true}" required>
      <option value="DRAFT">{{'DRAFT' | displayLabel}}</option>
      <option value="VALIDATED">{{'VALIDATED' | displayLabel}}</option>
      <option value="RETIRED">{{'RETIRED' | displayLabel}}</option>
     </select>
     <div class="sigeac-form-actions"><button type="button" (click)="removeRule(ri)">Quitar regla</button></div>
    </div>
    @if (rule.ruleType === 'QUANTITATIVE') {
     <fieldset>
      <legend>Variables de la regla</legend>
      @for (variable of rule.variables; track $index; let vi = $index) {
       <div class="sigeac-form-field">
        <label [for]="'variable-code-' + ri + '-' + vi">Código</label>
        <input [id]="'variable-code-' + ri + '-' + vi" [(ngModel)]="variable.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
        <label [for]="'variable-name-' + ri + '-' + vi">Nombre</label>
        <input [id]="'variable-name-' + ri + '-' + vi" [(ngModel)]="variable.name" [ngModelOptions]="{standalone: true}" required maxlength="300">
        <label [for]="'variable-unit-' + ri + '-' + vi">Unidad</label>
        <input [id]="'variable-unit-' + ri + '-' + vi" [(ngModel)]="variable.unit" [ngModelOptions]="{standalone: true}" required maxlength="100">
        <label [for]="'variable-type-' + ri + '-' + vi">Tipo</label>
        <select [id]="'variable-type-' + ri + '-' + vi" [(ngModel)]="variable.dataType" [ngModelOptions]="{standalone: true}" required>
         <option value="DECIMAL">{{'DECIMAL' | displayLabel}}</option>
         <option value="INTEGER">{{'INTEGER' | displayLabel}}</option>
        </select>
        <label [for]="'variable-validation-' + ri + '-' + vi">Validación</label>
        <input [id]="'variable-validation-' + ri + '-' + vi" [(ngModel)]="variable.validationDefinition" [ngModelOptions]="{standalone: true}" required maxlength="4000">
        <label class="sigeac-form-check"><input type="checkbox" [(ngModel)]="variable.required" [ngModelOptions]="{standalone: true}"> Obligatoria</label>
        <div class="sigeac-form-actions"><button type="button" (click)="removeVariable(rule, vi)">Quitar variable</button></div>
       </div>
      }
      <button type="button" (click)="addVariable(rule)">Agregar variable</button>
     </fieldset>
     <fieldset>
      <legend>Umbrales por opción de escala</legend>
      @for (threshold of rule.thresholds; track $index; let ti = $index) {
       <div class="sigeac-form-field">
        <label [for]="'threshold-option-' + ri + '-' + ti">Opción de escala</label>
        <select [id]="'threshold-option-' + ri + '-' + ti" [(ngModel)]="threshold.ratingOptionId" [ngModelOptions]="{standalone: true}" required>
         <option value="">Seleccione una opción</option>
         @for (option of scaleOptions(rule.scaleId); track option.id) { <option [value]="option.id">{{option.code}} · {{option.label}}</option> }
        </select>
        <label [for]="'threshold-lower-' + ri + '-' + ti">Límite inferior <span class="sigeac-optional">Opcional</span></label>
        <input [id]="'threshold-lower-' + ri + '-' + ti" type="number" [(ngModel)]="threshold.lowerBound" [ngModelOptions]="{standalone: true}">
        <label [for]="'threshold-upper-' + ri + '-' + ti">Límite superior <span class="sigeac-optional">Opcional</span></label>
        <input [id]="'threshold-upper-' + ri + '-' + ti" type="number" [(ngModel)]="threshold.upperBound" [ngModelOptions]="{standalone: true}">
        <label class="sigeac-form-check"><input type="checkbox" [(ngModel)]="threshold.lowerInclusive" [ngModelOptions]="{standalone: true}"> Incluye límite inferior</label>
        <label class="sigeac-form-check"><input type="checkbox" [(ngModel)]="threshold.upperInclusive" [ngModelOptions]="{standalone: true}"> Incluye límite superior</label>
        <div class="sigeac-form-actions"><button type="button" (click)="removeThreshold(rule, ti)">Quitar umbral</button></div>
       </div>
      }
      <button type="button" (click)="addThreshold(rule)">Agregar umbral</button>
     </fieldset>
    }
   }
   <button type="button" (click)="addRule()">Agregar regla</button>
  </fieldset>

  <fieldset>
   <legend>Definiciones por indicador</legend>
   @for (indicator of configuration.indicators; track $index; let di = $index) {
    <div class="sigeac-form-field">
     <h4>Definición {{di + 1}}</h4>
     <label [for]="'definition-indicator-' + di">Indicador</label>
     <select [id]="'definition-indicator-' + di" [(ngModel)]="indicator.nodeId" [ngModelOptions]="{standalone: true}" required>
      <option value="">Seleccione un indicador</option>
      @for (node of indicatorNodes(); track node.id) { <option [value]="node.id">{{nodeLabel(node)}}</option> }
     </select>
     <label [for]="'definition-nature-' + di">Naturaleza</label>
     <select [id]="'definition-nature-' + di" [(ngModel)]="indicator.nature" [ngModelOptions]="{standalone: true}" required>
      <option value="QUALITATIVE">{{'QUALITATIVE' | displayLabel}}</option>
      <option value="QUANTITATIVE">{{'QUANTITATIVE' | displayLabel}}</option>
     </select>
     <label [for]="'definition-standard-' + di">Estándar</label>
     <textarea [id]="'definition-standard-' + di" [(ngModel)]="indicator.standardText" [ngModelOptions]="{standalone: true}" required maxlength="20000"></textarea>
     <label [for]="'definition-period-' + di">Período de evaluación</label>
     <textarea [id]="'definition-period-' + di" [(ngModel)]="indicator.evaluationPeriodDefinition" [ngModelOptions]="{standalone: true}" required maxlength="4000"></textarea>
     <label [for]="'definition-scale-' + di">Escala <span class="sigeac-optional">Opcional</span></label>
     <select [id]="'definition-scale-' + di" [(ngModel)]="indicator.ratingScaleId" [ngModelOptions]="{standalone: true}">
      <option value="">Sin escala</option>
      @for (scale of configuration.scales; track scale.id) { <option [value]="scale.id">{{scale.code}} · {{scale.name}}</option> }
     </select>
     <label [for]="'definition-rule-' + di">Regla de valoración <span class="sigeac-optional">Opcional</span></label>
     <select [id]="'definition-rule-' + di" [(ngModel)]="indicator.valuationRuleId" [ngModelOptions]="{standalone: true}">
      <option value="">Sin regla</option>
      @for (rule of configuration.rules; track rule.id) { <option [value]="rule.id">{{ruleLabel(rule)}}</option> }
     </select>
     <div class="sigeac-form-actions"><button type="button" (click)="removeIndicator(di)">Quitar definición</button></div>
    </div>
    <fieldset>
     <legend>Elementos fundamentales</legend>
     @for (element of indicator.fundamentalElements; track $index; let ei = $index) {
      <div class="sigeac-form-field">
       <label [for]="'element-' + di + '-' + ei">Elemento</label>
       <input [id]="'element-' + di + '-' + ei" [(ngModel)]="indicator.fundamentalElements[ei]" [ngModelOptions]="{standalone: true}" required maxlength="4000">
       <div class="sigeac-form-actions"><button type="button" (click)="removeFundamentalElement(indicator, ei)">Quitar elemento</button></div>
      </div>
     }
     <button type="button" (click)="addFundamentalElement(indicator)">Agregar elemento</button>
    </fieldset>
    <fieldset>
     <legend>Fuentes requeridas</legend>
     @for (source of indicator.sources; track source.id; let fi = $index) {
      <div class="sigeac-form-field">
       <label [for]="'source-code-' + di + '-' + fi">Código</label>
       <input [id]="'source-code-' + di + '-' + fi" [(ngModel)]="source.code" [ngModelOptions]="{standalone: true}" required maxlength="100">
       <label [for]="'source-type-' + di + '-' + fi">Tipo</label>
       <select [id]="'source-type-' + di + '-' + fi" [(ngModel)]="source.sourceType" [ngModelOptions]="{standalone: true}" required>
        <option value="FILE">{{'FILE' | displayLabel}}</option>
        <option value="EXTERNAL_LINK">{{'EXTERNAL_LINK' | displayLabel}}</option>
        <option value="STRUCTURED_DATA">{{'STRUCTURED_DATA' | displayLabel}}</option>
        <option value="INSTITUTIONAL_REFERENCE">{{'INSTITUTIONAL_REFERENCE' | displayLabel}}</option>
       </select>
       <label [for]="'source-name-' + di + '-' + fi">Nombre</label>
       <input [id]="'source-name-' + di + '-' + fi" [(ngModel)]="source.name" [ngModelOptions]="{standalone: true}" required maxlength="300">
       <label [for]="'source-description-' + di + '-' + fi">Descripción</label>
       <textarea [id]="'source-description-' + di + '-' + fi" [(ngModel)]="source.description" [ngModelOptions]="{standalone: true}" required maxlength="4000"></textarea>
       <label class="sigeac-form-check"><input type="checkbox" [(ngModel)]="source.required" [ngModelOptions]="{standalone: true}"> Obligatoria</label>
       <label [for]="'source-min-' + di + '-' + fi">Cardinalidad mínima</label>
       <input [id]="'source-min-' + di + '-' + fi" type="number" min="1" [(ngModel)]="source.cardinalityMin" [ngModelOptions]="{standalone: true}" required>
       <label [for]="'source-max-' + di + '-' + fi">Cardinalidad máxima <span class="sigeac-optional">Opcional</span></label>
       <input [id]="'source-max-' + di + '-' + fi" type="number" min="1" [(ngModel)]="source.cardinalityMax" [ngModelOptions]="{standalone: true}">
       <label [for]="'source-period-' + di + '-' + fi">Regla de período</label>
       <input [id]="'source-period-' + di + '-' + fi" [(ngModel)]="source.periodRule" [ngModelOptions]="{standalone: true}" required maxlength="4000">
       <label [for]="'source-ordinal-' + di + '-' + fi">Orden</label>
       <input [id]="'source-ordinal-' + di + '-' + fi" type="number" min="1" [(ngModel)]="source.ordinal" [ngModelOptions]="{standalone: true}" required>
       <div class="sigeac-form-actions"><button type="button" (click)="removeSource(indicator, fi)">Quitar fuente</button></div>
      </div>
     }
     <button type="button" (click)="addSource(indicator)">Agregar fuente</button>
    </fieldset>
    <fieldset>
     <legend>Referencias normativas</legend>
     @for (reference of indicator.normativeReferences; track reference.id; let ri = $index) {
      <div class="sigeac-form-field">
       <label [for]="'reference-title-' + di + '-' + ri">Título</label>
       <input [id]="'reference-title-' + di + '-' + ri" [(ngModel)]="reference.title" [ngModelOptions]="{standalone: true}" required maxlength="500">
       <label [for]="'reference-issuer-' + di + '-' + ri">Emisor
         @if (reference.verificationStatus !== 'VERIFIED') { <span class="sigeac-optional">Opcional</span> }</label>
       <input [id]="'reference-issuer-' + di + '-' + ri" [(ngModel)]="reference.issuer" [ngModelOptions]="{standalone: true}"
         [required]="reference.verificationStatus === 'VERIFIED'" maxlength="300">
       <label [for]="'reference-edition-' + di + '-' + ri">Edición
         @if (reference.verificationStatus !== 'VERIFIED') { <span class="sigeac-optional">Opcional</span> }</label>
       <input [id]="'reference-edition-' + di + '-' + ri" [(ngModel)]="reference.edition" [ngModelOptions]="{standalone: true}"
         [required]="reference.verificationStatus === 'VERIFIED'" maxlength="200">
       <label [for]="'reference-document-' + di + '-' + ri">Referencia documental</label>
       <input [id]="'reference-document-' + di + '-' + ri" [(ngModel)]="reference.documentReference" [ngModelOptions]="{standalone: true}" required maxlength="2000">
       <label [for]="'reference-pages-' + di + '-' + ri">Páginas <span class="sigeac-optional">Opcional</span></label>
       <input [id]="'reference-pages-' + di + '-' + ri" [(ngModel)]="reference.pages" [ngModelOptions]="{standalone: true}" maxlength="200">
       <label [for]="'reference-status-' + di + '-' + ri">Verificación</label>
       <select [id]="'reference-status-' + di + '-' + ri" [(ngModel)]="reference.verificationStatus" [ngModelOptions]="{standalone: true}" required>
        <option value="PENDING_VALIDATION">{{'PENDING_VALIDATION' | displayLabel}}</option>
        <option value="VERIFIED">{{'VERIFIED' | displayLabel}}</option>
       </select>
       @if (reference.verificationStatus === 'VERIFIED') {
        <label [for]="'reference-disposition-' + di + '-' + ri">Disposición</label>
        <textarea [id]="'reference-disposition-' + di + '-' + ri" [(ngModel)]="reference.disposition" [ngModelOptions]="{standalone: true}" required maxlength="2000"></textarea>
        <label [for]="'reference-sha-' + di + '-' + ri">SHA-256</label>
        <input [id]="'reference-sha-' + di + '-' + ri" [(ngModel)]="reference.documentSha256" [ngModelOptions]="{standalone: true}"
          required minlength="64" maxlength="64" pattern="[0-9a-fA-F]{64}">
        <p>Huella hexadecimal de 64 caracteres del documento verificado.</p>
        <div class="sigeac-form-field"><label [for]="'reference-verifier-' + di + '-' + ri">Persona verificadora</label>
        <sec-person-picker [controlId]="'reference-verifier-' + di + '-' + ri" [(value)]="reference.verifiedBy" /></div>
        <label [for]="'reference-date-' + di + '-' + ri">Fecha de verificación</label>
        <input [id]="'reference-date-' + di + '-' + ri" type="datetime-local" [(ngModel)]="reference.verifiedAt" [ngModelOptions]="{standalone: true}" required>
       }
       <div class="sigeac-form-actions"><button type="button" (click)="removeReference(indicator, ri)">Quitar referencia</button></div>
      </div>
     }
     <button type="button" (click)="addReference(indicator)">Agregar referencia</button>
    </fieldset>
   }
   <button type="button" (click)="addIndicator()">Agregar definición</button>
  </fieldset>

  @if(message()){<p role="alert">{{message()}}</p>}
  <div class="sigeac-form-actions"><button type="submit" [disabled]="savingConfigured()">@if (savingConfigured()) { Guardando borrador… } @else if (editingVersion()) { Guardar cambios del borrador } @else { Crear borrador configurable }</button></div>
 </div>
 </form>}
 @if(version();as value){
 <section aria-labelledby="version-title">
  <h3 id="version-title">Versión cargada</h3>
  <p role="status">v{{value.versionNumber}} · {{value.status | displayLabel}} · revisión {{value.revision}} · {{referenceCount(value)}} referencia(s), {{pendingCount(value)}} pendiente(s)</p>
  @if(pendingCount(value)>0){<p role="alert">La activación institucional permanece bloqueada mientras existan referencias pendientes de validación.</p>}
  @if(value.status==='DRAFT'){<sec-publication-panel [version]="value" [configured]="true" (published)="published($event)"/>}
 </section>}
 @if(version();as value){@if(value.status!=='DRAFT'){
 <section aria-labelledby="applicability-title">
  <h3 id="applicability-title">Aplicabilidad institucional por carrera</h3>
  <p>La publicación no infiere vigencia. Registre una decisión explícita con procedencia.</p>
  @if(names.loading()){<p role="status">Consultando carreras…</p>}
  <form (ngSubmit)="decide(value)" class="sigeac-form-layout" [attr.aria-busy]="applicabilityBusy()"><div class="sigeac-form-grid">
   <div class="sigeac-form-field"><label for="career-id">Carrera</label><select id="career-id" [(ngModel)]="careerId" name="careerId" required><option value="">Seleccione una carrera</option>@for(career of names.careers();track career.id){<option [value]="career.id">{{career.data.name}}</option>}</select>
    @if(!names.loading() && names.careers().length===0){<p>No hay carreras disponibles para su sesión; la decisión no puede registrarse.</p>}</div>
   <div class="sigeac-form-field"><label for="decision">Decisión</label><select id="decision" [(ngModel)]="decision" name="decision"><option value="APPLICABLE">Aplicable</option><option value="NOT_APPLICABLE">No aplicable</option><option value="EXPIRED">Vencida</option></select></div>
   <div class="sigeac-form-field"><label for="valid-from">Vigente desde</label><input id="valid-from" type="date" [(ngModel)]="validFrom" name="validFrom" required></div>
   <div class="sigeac-form-field"><label for="valid-until">Vigente hasta <span class="sigeac-optional">Opcional</span></label><input id="valid-until" type="date" [(ngModel)]="validUntil" name="validUntil"></div>
   <div class="sigeac-form-field"><label for="authority">Autoridad competente</label><input id="authority" [(ngModel)]="authorityFunction" name="authorityFunction" required></div>
   <div class="sigeac-form-field"><label for="legal-basis">Base legal o decisión</label><input id="legal-basis" [(ngModel)]="legalBasis" name="legalBasis" required></div>
   <div class="sigeac-form-field sigeac-form-wide"><label for="decision-document">Documento de respaldo</label><input id="decision-document" [(ngModel)]="decisionDocument" name="decisionDocument" required></div>
   <div class="sigeac-form-field sigeac-form-wide"><label for="decision-reason">Motivo</label><textarea id="decision-reason" [(ngModel)]="decisionReason" name="decisionReason" required></textarea></div>
   <div class="sigeac-form-actions"><button type="submit" [disabled]="applicabilityBusy()">{{ applicabilityBusy() ? 'Registrando decisión…' : 'Registrar decisión' }}</button></div>
  </div>
  </form>
  @if(latestApplicability();as latest){<p role="status">Última decisión: {{latest.status | displayLabel}} · revisión {{latest.revision}} · desde {{latest.validFrom}}</p>}
 </section>}}
 @if(version() && message()){<p role="alert">{{message()}}</p>}
 </section>
 </div>`})
export class ModelEditorPage{
 readonly names=inject(EntityNamesService);
 private readonly notifications=inject(NotificationService);
 name=environment.demonstration?'Modelo Piloto Sintético':'';
 description=environment.demonstration?'Configuración demostrativa sin valor institucional':'';
 source=environment.demonstration?'Fuente sintética versionada con referencias pendientes':'';
 nodes:NodeDraft[]=[];
 configuration:ConfigurationDraft={indicators:[],scales:[],rules:[]};
 readonly modelId=signal('');
 readonly creatingModel=signal(false);
 readonly savingConfigured=signal(false);
 readonly version=signal<ModelVersion|null>(null);
 readonly message=signal('');
 readonly drafts=signal<readonly ModelVersion[]>([]);
 readonly draftsLoading=signal(false);
 readonly draftsError=signal('');
 readonly editingVersion=signal<ModelVersion|null>(null);
 selectedDraftId='';
 readonly applicability=signal<readonly ModelCareerApplicability[]>([]);
 readonly applicabilityBusy=signal(false);
 careerId='';
 decision:'APPLICABLE'|'NOT_APPLICABLE'|'EXPIRED'='APPLICABLE';
 validFrom=new Date().toISOString().slice(0,10);
 validUntil='';
 authorityFunction='Dirección de Carrera';
 legalBasis=environment.demonstration?'CL-011 (decisión sintética)':'';
 decisionDocument=environment.demonstration?'fixture://decisions/cl-011':'';
 decisionReason=environment.demonstration?'Solo prueba de software':'';
 constructor(private readonly api:ModelApi){
  if(environment.demonstration){
   this.nodes=draftNodes(defaultNodes());
   this.configuration=draftConfiguration(defaultConfiguration());
  }
 }
 createModel(){
  if(this.creatingModel())return;
  this.creatingModel.set(true);
  this.api.createModel(this.name,this.description).pipe(finalize(()=>this.creatingModel.set(false))).subscribe({next:m=>{this.modelId.set(m.id);this.selectedDraftId='';this.editingVersion.set(null);this.refreshDrafts(m.id);this.notifications.success('Modelo creado','El modelo está disponible para configurar sus versiones.');},error:()=>this.notifications.error('No se pudo crear el modelo','Revise los datos y sus permisos.')});
 }
 createConfigured(){
  if(this.savingConfigured())return;
  const issue=this.configurationIssue();
  if(issue){this.message.set(issue);return;}
  this.message.set('');
  const draft={source:this.source.trim(),nodes:this.nodes.map(toNode),configuration:toConfiguration(this.configuration)};
  const editing=this.editingVersion();
  this.savingConfigured.set(true);
  const request=editing?this.api.replaceConfigured(editing.id,editing.revision,draft):this.api.createConfiguredVersion(this.modelId(),draft);
  request.pipe(finalize(()=>this.savingConfigured.set(false))).subscribe({next:v=>{this.version.set(v);this.editingVersion.set(v);this.selectedDraftId=v.id;this.refreshDrafts();this.notifications.success(editing?'Borrador actualizado':'Borrador creado','La configuración se guardó correctamente.');},error:()=>this.notifications.error(editing?'No se pudo actualizar el borrador':'No se pudo crear el borrador','Revise la configuración e inténtelo nuevamente.')});
 }
 loadDraft(id:string){
  this.selectedDraftId=id;
  if(!id){this.editingVersion.set(null);return;}
  this.message.set('');
  this.draftsError.set('');
  this.api.configuredVersion(id).subscribe({next:v=>{this.hydrate(v);this.notifications.success('Borrador cargado','La configuración se cargó en los editores guiados.');},error:()=>this.draftsError.set('No se pudo cargar el borrador; recargue la lista e inténtelo nuevamente.')});
 }
 private refreshDrafts(modelId=this.modelId()){
  if(!modelId){this.drafts.set([]);return;}
  this.draftsLoading.set(true);this.draftsError.set('');
  this.api.configuredVersions(modelId).subscribe({
   next:rows=>{this.drafts.set(rows.filter(row=>row.status==='DRAFT'));this.draftsLoading.set(false);},
   error:()=>{this.draftsLoading.set(false);this.drafts.set([]);this.draftsError.set('No se pudieron consultar los borradores; puede completar el formulario y crear uno nuevo.');}
  });
 }
 private hydrate(version:ModelVersion){
  this.version.set(version);this.editingVersion.set(version);this.selectedDraftId=version.id;
  this.source=version.source;
  this.nodes=draftNodes(version.criteria??[]);
  this.configuration=version.configuration?draftConfiguration(version.configuration):{indicators:[],scales:[],rules:[]};
  this.message.set('');
 }
 published(version:ModelVersion){this.version.set(version);this.refreshDrafts();this.api.applicability(version.id).subscribe({next:values=>this.applicability.set(values),error:()=>this.applicability.set([])});}
 decide(version:ModelVersion){if(this.applicabilityBusy())return;if(!this.careerId){this.message.set('Indique la carrera.');return;}this.applicabilityBusy.set(true);const revision=this.latestApplicability()?.revision??0;const input:ApplicabilityInput={careerId:this.careerId,decision:this.decision,validFrom:this.validFrom,validUntil:this.validUntil||null,provenance:{authorityFunction:this.authorityFunction,legalBasis:this.legalBasis,documentReference:this.decisionDocument,reason:this.decisionReason}};this.api.decideApplicability(version.id,revision,input).pipe(finalize(()=>this.applicabilityBusy.set(false))).subscribe({next:value=>{this.applicability.set([...this.applicability(),value]);this.notifications.success('Decisión registrada','La aplicabilidad se actualizó con su fundamento.');},error:()=>{this.notifications.error('No se pudo registrar la decisión','Revise la carrera, la vigencia y sus permisos.');}});}
 latestApplicability():ModelCareerApplicability|null{const values=this.applicability().filter(value=>value.careerId===this.careerId);return values.length?values[values.length-1]:null;}
 referenceCount(version:ModelVersion){return version.configuration?.indicators.reduce((total,indicator)=>total+(indicator.normativeReferences?.length??0),0)??0;}
 pendingCount(version:ModelVersion){return version.configuration?.indicators.reduce((total,indicator)=>total+(indicator.normativeReferences?.filter(reference=>reference.verificationStatus==='PENDING_VALIDATION').length??0),0)??0;}
 addCriterion(){this.nodes.push(emptyNode('CRITERION',nextPosition(this.nodes)));}
 removeCriterion(index:number){this.nodes.splice(index,1);this.pruneConfiguration();}
 addSubcriterion(criterion:NodeDraft){criterion.children.push(emptyNode('SUBCRITERION',nextPosition(criterion.children)));}
 removeSubcriterion(criterion:NodeDraft,index:number){criterion.children.splice(index,1);this.pruneConfiguration();}
 addIndicatorNode(subcriterion:NodeDraft){subcriterion.children.push(emptyNode('INDICATOR',nextPosition(subcriterion.children)));}
 removeIndicatorNode(subcriterion:NodeDraft,index:number){subcriterion.children.splice(index,1);this.pruneConfiguration();}
 indicatorNodes():readonly NodeDraft[]{return flattenDraftNodes(this.nodes).filter(node=>node.nodeType==='INDICATOR');}
 nodeLabel(node:NodeDraft){return `${node.code.trim()||'Sin código'} · ${node.name.trim()||'Sin nombre'}`;}
 addScale(){this.configuration.scales.push(emptyScale());}
 removeScale(index:number){this.configuration.scales.splice(index,1);this.pruneConfiguration();}
 addScaleOption(scale:ScaleDraft){scale.options.push(emptyScaleOption(nextPosition(scale.options)));}
 removeScaleOption(scale:ScaleDraft,index:number){scale.options.splice(index,1);this.pruneConfiguration();}
 scaleOptions(scaleId:string):readonly ScaleOptionDraft[]{return this.configuration.scales.find(scale=>scale.id===scaleId)?.options??[];}
 addRule(){this.configuration.rules.push({id:newId(),indicatorNodeId:'',ruleType:'MANUAL_QUALITATIVE',methodDefinition:'',formulaDefinition:'',strategyKey:'',strategyVersion:'',scaleId:'',variables:[],thresholds:[],missingDataPolicy:'EXCLUDE',status:'DRAFT'});}
 removeRule(index:number){this.configuration.rules.splice(index,1);this.pruneConfiguration();}
 changeRuleType(rule:RuleDraft,type:RuleType){
  rule.ruleType=type;
  if(type==='MANUAL_QUALITATIVE'){rule.formulaDefinition='';rule.strategyKey='';rule.strategyVersion='';rule.variables=[];rule.thresholds=[];}
 }
 changeRuleScale(rule:RuleDraft,scaleId:string){
  if(rule.scaleId!==scaleId)rule.thresholds=[];
  rule.scaleId=scaleId;
 }
 addVariable(rule:RuleDraft){rule.variables.push({code:'',name:'',unit:'',dataType:'DECIMAL',required:true,validationDefinition:''});}
 removeVariable(rule:RuleDraft,index:number){rule.variables.splice(index,1);}
 addThreshold(rule:RuleDraft){rule.thresholds.push({ratingOptionId:'',lowerBound:null,upperBound:null,lowerInclusive:true,upperInclusive:false});}
 removeThreshold(rule:RuleDraft,index:number){rule.thresholds.splice(index,1);}
 ruleLabel(rule:RuleDraft){const node=this.indicatorNodes().find(item=>item.id===rule.indicatorNodeId);return `${node?this.nodeLabel(node):'Sin indicador'} · ${displayLabel(rule.ruleType)} · ${rule.methodDefinition.trim()||'Sin método'}`;}
 addIndicator(){this.configuration.indicators.push({nodeId:'',nature:'QUALITATIVE',standardText:'',fundamentalElements:[],evaluationPeriodDefinition:'',ratingScaleId:'',valuationRuleId:'',sources:[],normativeReferences:[]});}
 removeIndicator(index:number){this.configuration.indicators.splice(index,1);this.pruneConfiguration();}
 addFundamentalElement(indicator:IndicatorDraft){indicator.fundamentalElements.push('');}
 removeFundamentalElement(indicator:IndicatorDraft,index:number){indicator.fundamentalElements.splice(index,1);}
 addSource(indicator:IndicatorDraft){indicator.sources.push({id:newId(),indicatorNodeId:indicator.nodeId,code:'',sourceType:'FILE',name:'',description:'',required:true,cardinalityMin:1,cardinalityMax:null,periodRule:'',ordinal:nextOrdinal(indicator.sources)});}
 removeSource(indicator:IndicatorDraft,index:number){indicator.sources.splice(index,1);}
 addReference(indicator:IndicatorDraft){indicator.normativeReferences.push({id:newId(),title:'',issuer:'',edition:'',documentReference:'',documentSha256:'',pages:'',disposition:'',verificationStatus:'PENDING_VALIDATION',verifiedBy:'',verifiedAt:''});}
 removeReference(indicator:IndicatorDraft,index:number){indicator.normativeReferences.splice(index,1);}
 private pruneConfiguration(){
  const indicatorIds=new Set(this.indicatorNodes().map(node=>node.id));
  const scaleIds=new Set(this.configuration.scales.map(scale=>scale.id));
  this.configuration.rules=this.configuration.rules.filter(rule=>indicatorIds.has(rule.indicatorNodeId));
  for(const rule of this.configuration.rules){
   if(rule.scaleId&&!scaleIds.has(rule.scaleId)){rule.scaleId='';rule.thresholds=[];}
   else{
    const optionIds=new Set(this.scaleOptions(rule.scaleId).map(option=>option.id));
    rule.thresholds=rule.thresholds.filter(threshold=>optionIds.has(threshold.ratingOptionId));
   }
  }
  const ruleIds=new Set(this.configuration.rules.map(rule=>rule.id));
  this.configuration.indicators=this.configuration.indicators.filter(indicator=>indicatorIds.has(indicator.nodeId));
  for(const indicator of this.configuration.indicators){
   if(indicator.ratingScaleId&&!scaleIds.has(indicator.ratingScaleId))indicator.ratingScaleId='';
   if(indicator.valuationRuleId&&!ruleIds.has(indicator.valuationRuleId))indicator.valuationRuleId='';
   indicator.sources.forEach((source,index)=>{source.indicatorNodeId=indicator.nodeId;if(source.ordinal<1)source.ordinal=index+1;});
  }
 }
 private configurationIssue():string{
  if(!this.source.trim())return 'Indique la fuente de la versión.';
  if(this.nodes.length===0)return 'Agregue al menos un criterio a la jerarquía.';
  if(findInvalidNode(this.nodes))return 'Complete código, nombre y posición en todos los nodos; cada criterio y subcriterio debe contener al menos un hijo y los indicadores no admiten hijos.';
  const indicatorIds=new Set(this.indicatorNodes().map(node=>node.id));
  for(const scale of this.configuration.scales){
   if(!scale.code.trim()||!scale.name.trim()||scale.options.length===0)return 'Complete código y nombre de las escalas y agregue al menos una opción.';
   if(scale.options.some(option=>!option.code.trim()||!option.label.trim()||option.position<1))return 'Complete código, etiqueta y posición de todas las opciones de escala.';
   if(hasDuplicate(scale.options.map(option=>option.code.trim())))return 'Los códigos de las opciones de una escala deben ser distintos.';
   if(hasDuplicate(scale.options.map(option=>String(option.position))))return 'Las posiciones de las opciones de una escala deben ser distintas.';
  }
  const ruleIds=new Set(this.configuration.rules.map(rule=>rule.id));
  for(const rule of this.configuration.rules){
   if(!rule.indicatorNodeId||!indicatorIds.has(rule.indicatorNodeId))return 'Cada regla debe apuntar a un indicador existente de la jerarquía.';
   if(!rule.methodDefinition.trim()||!rule.missingDataPolicy.trim()||!rule.status)return 'Complete método, política de datos faltantes y estado en todas las reglas.';
   if(rule.ruleType==='MANUAL_QUALITATIVE'){
    if(!rule.scaleId||!this.configuration.scales.some(scale=>scale.id===rule.scaleId))return 'Toda regla cualitativa manual exige una escala existente.';
   } else if(rule.scaleId&&!this.configuration.scales.some(scale=>scale.id===rule.scaleId)){
    return 'La escala de una regla debe existir en la configuración.';
   }
   if(rule.variables.some(variable=>!variable.code.trim()||!variable.name.trim()||!variable.unit.trim()||!variable.validationDefinition.trim()))return 'Complete código, nombre, unidad y validación de todas las variables.';
   if(hasDuplicate(rule.variables.map(variable=>variable.code.trim())))return 'Los códigos de las variables de una regla deben ser distintos.';
   const optionIds=new Set(this.scaleOptions(rule.scaleId).map(option=>option.id));
   for(const threshold of rule.thresholds){
    if(!threshold.ratingOptionId||!optionIds.has(threshold.ratingOptionId))return 'Cada umbral debe usar una opción de la escala seleccionada.';
    if(threshold.lowerBound!==null&&threshold.upperBound!==null&&Number(threshold.lowerBound)>Number(threshold.upperBound))return 'El límite inferior de un umbral no puede superar al superior.';
   }
  }
  for(const indicator of this.configuration.indicators){
   if(!indicator.nodeId||!indicatorIds.has(indicator.nodeId))return 'Cada definición debe apuntar a un indicador existente de la jerarquía.';
   if(!indicator.standardText.trim()||!indicator.evaluationPeriodDefinition.trim())return 'Complete el estándar y el período de evaluación de cada definición.';
   if(indicator.ratingScaleId&&!this.configuration.scales.some(scale=>scale.id===indicator.ratingScaleId))return 'La escala de una definición debe existir en la configuración.';
   if(indicator.valuationRuleId&&!ruleIds.has(indicator.valuationRuleId))return 'La regla de una definición debe existir en la configuración.';
   if(hasDuplicate(indicator.sources.map(source=>source.code.trim())))return 'Los códigos de las fuentes de un indicador deben ser distintos.';
   if(hasDuplicate(indicator.sources.map(source=>String(source.ordinal))))return 'El orden de las fuentes de un indicador debe ser distinto.';
   for(const source of indicator.sources){
    if(!source.code.trim()||!source.name.trim()||!source.description.trim()||!source.periodRule.trim()||source.cardinalityMin<1||source.ordinal<1)return 'Complete código, nombre, descripción, período, cardinalidad y orden de todas las fuentes.';
    if(source.cardinalityMax!==null&&Number(source.cardinalityMax)<Number(source.cardinalityMin))return 'La cardinalidad máxima de una fuente no puede ser menor que la mínima.';
   }
   for(const reference of indicator.normativeReferences){
    if(!reference.title.trim()||!reference.documentReference.trim())return 'Complete título y referencia documental de todas las referencias normativas.';
    if(reference.verificationStatus!=='VERIFIED')continue;
    if(!reference.issuer.trim()||!reference.edition.trim())return 'Toda referencia verificada exige emisor y edición.';
    if(!reference.disposition.trim())return 'Toda referencia verificada exige una disposición.';
    if(!/^[0-9a-fA-F]{64}$/.test(reference.documentSha256.trim()))return 'Toda referencia verificada exige una huella SHA-256 hexadecimal de 64 caracteres.';
    if(!reference.verifiedBy.trim()||!instant(reference.verifiedAt))return 'Toda referencia verificada exige persona y fecha de verificación válidas.';
   }
  }
  return '';
 }
}

function newId():string{return crypto.randomUUID();}

function emptyNode(nodeType:NodeType,position:number):NodeDraft{return{id:newId(),code:'',name:'',description:'',position,nodeType,children:[]};}

function emptyScale():ScaleDraft{return{id:newId(),code:'',name:'',options:[emptyScaleOption(1)]};}

function emptyScaleOption(position:number):ScaleOptionDraft{return{id:newId(),code:'',label:'',position,declaredValue:null};}

function nextPosition(items:readonly {position:number}[]):number{return items.reduce((max,item)=>Math.max(max,Number(item.position)||0),0)+1;}

function nextOrdinal(items:readonly {ordinal:number}[]):number{return items.reduce((max,item)=>Math.max(max,Number(item.ordinal)||0),0)+1;}

function hasDuplicate(values:readonly string[]):boolean{
 const present=values.filter(value=>value.length>0);
 return new Set(present).size!==present.length;
}

function flattenDraftNodes(nodes:readonly NodeDraft[]):readonly NodeDraft[]{return nodes.flatMap(node=>[node,...flattenDraftNodes(node.children)]);}

function findInvalidNode(nodes:readonly NodeDraft[]):NodeDraft|undefined{
 for(const node of nodes){
  if(!node.code.trim()||!node.name.trim()||node.position<1)return node;
  if(node.nodeType==='INDICATOR'&&node.children.length>0)return node;
  if(node.nodeType!=='INDICATOR'&&node.children.length===0)return node;
  const child=findInvalidNode(node.children);
  if(child)return child;
 }
 return undefined;
}

function draftNodes(nodes:readonly ModelNode[],fallback:NodeType='CRITERION'):NodeDraft[]{
 return nodes.map(node=>{
  const nodeType=node.nodeType??fallback;
  const childFallback:NodeType=nodeType==='CRITERION'?'SUBCRITERION':'INDICATOR';
  return{id:node.id??newId(),code:node.code,name:node.name,description:node.description,position:node.position,nodeType,children:draftNodes(node.children,childFallback)};
 });
}

function draftConfiguration(configuration:ModelConfiguration):ConfigurationDraft{
 return{
  scales:configuration.scales.map(scale=>({id:scale.id??newId(),code:scale.code,name:scale.name,options:scale.options.map(option=>({id:option.id??newId(),code:option.code,label:option.label,position:option.position,declaredValue:option.declaredValue??null}))})),
  rules:configuration.rules.map(rule=>({id:rule.id??newId(),indicatorNodeId:rule.indicatorNodeId,ruleType:rule.ruleType,methodDefinition:rule.methodDefinition,formulaDefinition:rule.formulaDefinition??'',strategyKey:rule.strategyKey??'',strategyVersion:rule.strategyVersion??'',scaleId:rule.scaleId??'',variables:rule.variables.map(variable=>({...variable})),thresholds:rule.thresholds.map(threshold=>({ratingOptionId:threshold.ratingOptionId,lowerBound:threshold.lowerBound??null,upperBound:threshold.upperBound??null,lowerInclusive:threshold.lowerInclusive,upperInclusive:threshold.upperInclusive})),missingDataPolicy:rule.missingDataPolicy,status:rule.status})),
  indicators:configuration.indicators.map(indicator=>({nodeId:indicator.nodeId,nature:indicator.nature,standardText:indicator.standardText,fundamentalElements:[...indicator.fundamentalElements],evaluationPeriodDefinition:indicator.evaluationPeriodDefinition,ratingScaleId:indicator.ratingScaleId??'',valuationRuleId:indicator.valuationRuleId??'',sources:indicator.sources.map(source=>({id:source.id??newId(),indicatorNodeId:source.indicatorNodeId,code:source.code,sourceType:source.sourceType,name:source.name,description:source.description,required:source.required,cardinalityMin:source.cardinalityMin,cardinalityMax:source.cardinalityMax??null,periodRule:source.periodRule,ordinal:source.ordinal})),normativeReferences:(indicator.normativeReferences??[]).map(reference=>({id:reference.id??newId(),title:reference.title,issuer:reference.issuer??'',edition:reference.edition??'',documentReference:reference.documentReference,documentSha256:reference.documentSha256??'',pages:reference.pages??'',disposition:reference.disposition??'',verificationStatus:reference.verificationStatus,verifiedBy:reference.verifiedBy??'',verifiedAt:reference.verifiedAt??''}))}))
 };
}

function toNode(node:NodeDraft):ModelNode{
 return{id:node.id,code:node.code.trim(),name:node.name.trim(),description:node.description.trim(),position:Number(node.position),nodeType:node.nodeType,children:node.children.map(toNode)};
}

function toConfiguration(configuration:ConfigurationDraft):ModelConfiguration{
 return{
  scales:configuration.scales.map(scale=>({id:scale.id,code:scale.code.trim(),name:scale.name.trim(),options:scale.options.map(option=>({id:option.id,code:option.code.trim(),label:option.label.trim(),position:Number(option.position),declaredValue:optionalNumber(option.declaredValue)}))})),
  rules:configuration.rules.map(rule=>{
   const manual=rule.ruleType==='MANUAL_QUALITATIVE';
   return{id:rule.id,indicatorNodeId:rule.indicatorNodeId,ruleType:rule.ruleType,methodDefinition:rule.methodDefinition.trim(),
    formulaDefinition:manual?null:optional(rule.formulaDefinition),strategyKey:manual?null:optional(rule.strategyKey),
    strategyVersion:manual?null:optional(rule.strategyVersion),scaleId:optional(rule.scaleId),
    variables:manual?[]:rule.variables.map(variable=>({code:variable.code.trim(),name:variable.name.trim(),unit:variable.unit.trim(),dataType:variable.dataType,required:variable.required,validationDefinition:variable.validationDefinition.trim()})),
    thresholds:manual?[]:rule.thresholds.map(threshold=>({ratingOptionId:threshold.ratingOptionId,lowerBound:numberOrNull(threshold.lowerBound),upperBound:numberOrNull(threshold.upperBound),lowerInclusive:threshold.lowerInclusive,upperInclusive:threshold.upperInclusive})),
    missingDataPolicy:rule.missingDataPolicy.trim(),status:rule.status};
  }),
  indicators:configuration.indicators.map(indicator=>({nodeId:indicator.nodeId,nature:indicator.nature,standardText:indicator.standardText.trim(),fundamentalElements:indicator.fundamentalElements.map(element=>element.trim()).filter(element=>element.length>0),evaluationPeriodDefinition:indicator.evaluationPeriodDefinition.trim(),ratingScaleId:optional(indicator.ratingScaleId),valuationRuleId:optional(indicator.valuationRuleId),sources:indicator.sources.map(source=>({id:source.id,indicatorNodeId:indicator.nodeId,code:source.code.trim(),sourceType:source.sourceType,name:source.name.trim(),description:source.description.trim(),required:source.required,cardinalityMin:Number(source.cardinalityMin),cardinalityMax:numberOrNull(source.cardinalityMax),periodRule:source.periodRule.trim(),ordinal:Number(source.ordinal)})),normativeReferences:indicator.normativeReferences.map(toReference)}))
 };
}

function toReference(reference:ReferenceDraft):NormativeReference{
 const verified=reference.verificationStatus==='VERIFIED';
 return{id:reference.id,title:reference.title.trim(),issuer:optional(reference.issuer),edition:optional(reference.edition),documentReference:reference.documentReference.trim(),documentSha256:optional(reference.documentSha256),pages:optional(reference.pages),disposition:verified?optional(reference.disposition):null,verificationStatus:reference.verificationStatus,verifiedBy:verified?optional(reference.verifiedBy):null,verifiedAt:verified?instant(reference.verifiedAt):null};
}

function optional(value:string):string|null{return value.trim()===''?null:value.trim();}

function numberOrNull(value:number|null):number|null{return value===null||Number.isNaN(Number(value))?null:Number(value);}

function optionalNumber(value:number|null):number|undefined{return value===null||Number.isNaN(Number(value))?undefined:Number(value);}

function instant(value:string):string|null{
 if(!value.trim())return null;
 const date=new Date(value);
 return Number.isNaN(date.getTime())?null:date.toISOString();
}

function defaultNodes():readonly ModelNode[]{return[{id:'62000000-0000-0000-0000-000000001020',code:'C-1',name:'Criterio sintético',description:'',position:1,nodeType:'CRITERION',children:[{id:'62000000-0000-0000-0000-000000001010',code:'SC-1',name:'Subcriterio sintético',description:'',position:1,nodeType:'SUBCRITERION',children:[{id:'62000000-0000-0000-0000-000000001001',code:'I-CUAL',name:'Indicador cualitativo sintético',description:'',position:1,nodeType:'INDICATOR',children:[]},{id:'62000000-0000-0000-0000-000000001002',code:'I-CUAN',name:'Indicador cuantitativo sintético',description:'',position:2,nodeType:'INDICATOR',children:[]}]}]}];}

function defaultConfiguration():ModelConfiguration{return{scales:[{id:'62000000-0000-0000-0000-000000001030',code:'ESC-CUAL',name:'Escala sintética',options:[{id:'62000000-0000-0000-0000-000000001031',code:'DECLARADO',label:'Declarado',position:1,declaredValue:1}]}],indicators:[{nodeId:'62000000-0000-0000-0000-000000001001',nature:'QUALITATIVE',standardText:'Estándar cualitativo sintético',fundamentalElements:['Elemento sintético'],evaluationPeriodDefinition:'Ciclo sintético 2026',ratingScaleId:'62000000-0000-0000-0000-000000001030',valuationRuleId:'62000000-0000-0000-0000-000000001050',sources:[{id:'62000000-0000-0000-0000-000000001060',indicatorNodeId:'62000000-0000-0000-0000-000000001001',code:'F-1',sourceType:'FILE',name:'Fuente sintética F-1',description:'No representa requisitos normativos oficiales',required:true,cardinalityMin:1,cardinalityMax:null,periodRule:'Período sintético 2026',ordinal:1}],normativeReferences:[{id:'62000000-0000-0000-0000-000000002001',title:'Referencia sintética pendiente',issuer:null,edition:null,documentReference:'fixture://normative/pending',documentSha256:null,pages:null,disposition:null,verificationStatus:'PENDING_VALIDATION',verifiedBy:null,verifiedAt:null}]},{nodeId:'62000000-0000-0000-0000-000000001002',nature:'QUANTITATIVE',standardText:'Estándar cuantitativo sintético',fundamentalElements:[],evaluationPeriodDefinition:'Año sintético 2026',ratingScaleId:null,valuationRuleId:'62000000-0000-0000-0000-000000001051',sources:[{id:'62000000-0000-0000-0000-000000001062',indicatorNodeId:'62000000-0000-0000-0000-000000001002',code:'F-1',sourceType:'STRUCTURED_DATA',name:'Fuente sintética F-1',description:'No representa requisitos normativos oficiales',required:true,cardinalityMin:1,cardinalityMax:null,periodRule:'Período sintético 2026',ordinal:1}],normativeReferences:[{id:'62000000-0000-0000-0000-000000002002',title:'Referencia sintética pendiente',issuer:null,edition:null,documentReference:'fixture://normative/pending-2',documentSha256:null,pages:null,disposition:null,verificationStatus:'PENDING_VALIDATION',verifiedBy:null,verifiedAt:null}]}],rules:[{id:'62000000-0000-0000-0000-000000001050',indicatorNodeId:'62000000-0000-0000-0000-000000001001',ruleType:'MANUAL_QUALITATIVE',methodDefinition:'Valoración cualitativa sintética',formulaDefinition:null,strategyKey:null,strategyVersion:null,scaleId:'62000000-0000-0000-0000-000000001030',variables:[],thresholds:[],missingDataPolicy:'EXCLUDE',status:'DRAFT'},{id:'62000000-0000-0000-0000-000000001051',indicatorNodeId:'62000000-0000-0000-0000-000000001002',ruleType:'QUANTITATIVE',methodDefinition:'Valoración cuantitativa sintética',formulaDefinition:'metadata -> data.valor',strategyKey:'synthetic',strategyVersion:'1',scaleId:null,variables:[{code:'VALOR',name:'Valor sintético',unit:'unidad',dataType:'DECIMAL',required:true,validationDefinition:'0..1'}],thresholds:[],missingDataPolicy:'EXCLUDE',status:'DRAFT'}]};}
