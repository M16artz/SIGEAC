import {ChangeDetectionStrategy, Component, DestroyRef, Input, OnChanges, OnInit, SimpleChanges, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {DatePipe} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ProcessApi, ProcessView} from '../../processes/data-access/process-api.service';
import {ReviewApi} from '../data-access/review-api.service';
import {
  ReviewDecisionView,
  ReviewInboxEntry,
  ReviewOutcomeCommand
} from '../data-access/review.models';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {EvidenceReferenceComponent} from '../../../shared/labels/evidence-reference.component';
import {RouterLink} from '@angular/router';
import {Subscription, finalize, switchMap} from 'rxjs';

const OUTCOME_OPTIONS: ReviewOutcomeCommand['outcome'][] = ['ACCEPTED', 'OBSERVED', 'REJECTED'];

interface CoverageOutcomeDraft {
  readonly requiredSourceId: string;
  outcome: ReviewOutcomeCommand['outcome'];
  note: string;
}

@Component({
  selector: 'sec-document-review-inbox',
  standalone: true,
  imports: [FormsModule, DatePipe, DisplayLabelPipe, EvidenceReferenceComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page sigeac-page--balanced">
    <header class="sigeac-page-header">
      <span class="sigeac-badge">Revisión documental</span>
      <h2>Revisión documental</h2>
      <p>Revise las evidencias remitidas y consulte las decisiones por cobertura.</p>
    </header>
    <section class="sigeac-page-body" [attr.aria-busy]="loading()">
      <label for="review-process">Proceso</label>
      <select id="review-process" [ngModel]="processId" (ngModelChange)="selectProcess($event)">
        <option value="">Seleccione un proceso</option>
        @for (process of processes(); track process.id) {
          <option [value]="process.id">{{process.code}} · {{process.name}}</option>
        }
      </select>

      @if (error() ?? processesError(); as message) { <p role="alert">{{message}}</p> }
      @if (!processId) {
        <p role="status">Seleccione un proceso para revisar sus evidencias remitidas.</p>
      } @else if (!loading() && entries().length === 0) {
        <p role="status">No hay versiones pendientes de revisión documental.</p>
      } @else if (entries().length > 0) {
        <div class="sigeac-table-scroll" tabindex="0" role="region" aria-label="Bandeja de revisión">
        <table class="sigeac-table-layout sigeac-table-layout--review-inbox">
          <caption>Bandeja del revisor: versiones más recientes remitidas por cada evidencia</caption>
          <thead>
            <tr><th scope="col">Título</th><th scope="col">Versión</th><th scope="col">Remisión</th>
                <th scope="col">Coberturas</th><th scope="col">Acción</th></tr>
          </thead>
          <tbody>
            @for (entry of entries(); track entry.versionId) {
              <tr>
                <td>{{entry.title}}</td>
                <td>{{entry.revisionNumber}}</td>
                <td>{{entry.submittedAt | date:'medium'}}</td>
                <td>{{entry.coveredRequiredSourceIds.length}}</td>
                <td><button type="button" (click)="evaluate(entry)">Evaluar</button></td>
              </tr>
            }
          </tbody>
        </table>
        </div>
      }

      @if (selected(); as entry) {
        <section aria-labelledby="review-decision-form">
          <h3 id="review-decision-form">Decisión documental de "{{entry.title}}"</h3>
          @if (decisionError()) { <p role="alert">{{decisionError()}}</p> }
          <form (ngSubmit)="record()" class="sigeac-form-layout" [attr.aria-busy]="deciding()"><div class="sigeac-form-grid">
            <fieldset>
              <legend>Resultado por cobertura</legend>
              @for (draft of drafts(); track draft.requiredSourceId) {
                <div class="sigeac-form-grid">
                  <div class="sigeac-form-field"><label [for]="'outcome-' + draft.requiredSourceId"><sec-evidence-reference [versionId]="entry.versionId" [sourceId]="draft.requiredSourceId" /></label>
                  <select [id]="'outcome-' + draft.requiredSourceId"
                          [ngModel]="draft.outcome"
                          [ngModelOptions]="{standalone: true}"
                          (ngModelChange)="setOutcome(draft, $event)">
                    @for (option of outcomeOptions; track option) {
                      <option [value]="option">{{option | displayLabel}}</option>
                    }
                  </select></div>
                  @if (draft.outcome !== 'ACCEPTED') {
                    <div class="sigeac-form-field"><label [for]="'note-' + draft.requiredSourceId">Fundamento de la observación</label>
                    <textarea [id]="'note-' + draft.requiredSourceId"
                              [ngModel]="draft.note"
                              [ngModelOptions]="{standalone: true}"
                              (ngModelChange)="setNote(draft, $event)"
                              maxlength="4000"></textarea></div>
                  }
                </div>
              }
            </fieldset>
            <div class="sigeac-form-field sigeac-form-wide"><label for="review-justification">Justificación global</label>
            <textarea id="review-justification" [ngModel]="justification()"
                      [ngModelOptions]="{standalone: true}"
                      (ngModelChange)="justification.set($event)"
                      maxlength="4000" required></textarea></div>
            <div class="sigeac-form-check sigeac-form-wide">
            <label for="self-review-exception">Excepción de autorrevisión autorizada</label>
            <input id="self-review-exception" type="checkbox" [ngModel]="exception()"
                   [ngModelOptions]="{standalone: true}"
                   (ngModelChange)="exception.set($event)">
            </div>
            @if (exception()) {
              <div class="sigeac-form-field sigeac-form-wide"><label for="self-review-reason">Motivo auditado de la excepción</label>
              <textarea id="self-review-reason" [ngModel]="exceptionReason()"
                        [ngModelOptions]="{standalone: true}"
                        (ngModelChange)="exceptionReason.set($event)"
                        maxlength="4000"></textarea></div>
            }
            <div class="sigeac-form-actions"><button type="submit" [disabled]="deciding()">{{ deciding() ? 'Registrando decisión…' : 'Registrar decisión' }}</button>
            <button type="button" (click)="cancel()">Cancelar</button>
            </div></div>
          </form>
        </section>
      }

      @if (decisions().length > 0) {
        <section aria-labelledby="review-decision-history">
          <h3 id="review-decision-history">Historial de decisiones del proceso</h3>
          <div class="sigeac-table-scroll" tabindex="0" role="region" aria-label="Historial de decisiones">
          <table class="sigeac-table-layout sigeac-table-layout--review-history">
            <caption>Decisiones documentales y resultados por fuente</caption>
            <thead>
              <tr><th scope="col">Versión</th><th scope="col">Decisión</th><th scope="col">Fecha</th>
                  <th scope="col">Revisión</th><th scope="col">Resultados</th></tr>
            </thead>
            <tbody>
              @for (decision of decisions(); track decision.id) {
                <tr>
                  <td><a [routerLink]="['/evidence/versions', decision.versionId]"><sec-evidence-reference [versionId]="decision.versionId" /></a></td>
                  <td>{{decision.decision | displayLabel}}</td>
                  <td>{{decision.reviewedAt | date:'medium'}}</td>
                  <td>{{decision.revision}}</td>
                  <td>
                    <ul>
                      @for (outcome of decision.outcomes; track outcome.requiredSourceId) {
                        <li><sec-evidence-reference [versionId]="decision.versionId" [sourceId]="outcome.requiredSourceId" />: {{outcome.outcome | displayLabel}}</li>
                      }
                    </ul>
                  </td>
                </tr>
              }
            </tbody>
          </table>
          </div>
        </section>
      }
    </section>
    </div>
  `
})
export class DocumentReviewInboxPage implements OnInit, OnChanges {
  private readonly notifications = inject(NotificationService);
  @Input() processId = '';
  private readonly api = inject(ReviewApi);
  private readonly processApi = inject(ProcessApi);
  private readonly destroyRef = inject(DestroyRef);
  private listRequest?: Subscription;
  private selectionChanged = false;
  readonly processes = signal<readonly ProcessView[]>([]);
  readonly entries = signal<readonly ReviewInboxEntry[]>([]);
  readonly decisions = signal<readonly ReviewDecisionView[]>([]);
  readonly selected = signal<ReviewInboxEntry | null>(null);
  readonly drafts = signal<readonly CoverageOutcomeDraft[]>([]);
  readonly justification = signal('');
  readonly exception = signal(false);
  readonly exceptionReason = signal('');
  readonly deciding = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly processesError = signal<string | null>(null);
  readonly decisionError = signal<string | null>(null);
  readonly outcomeOptions = OUTCOME_OPTIONS;

  ngOnInit(): void {
    this.processApi.list().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: processes => {
        this.processes.set(processes);
        if (this.selectionChanged) return;
        if (!this.processId && processes.length === 1) this.processId = processes[0].id;
        this.load();
      },
      error: () => this.processesError.set('No fue posible consultar los procesos.')
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['processId'];
    if (change && !change.firstChange) this.selectProcess(this.processId);
  }

  selectProcess(processId: string): void {
    this.selectionChanged = true;
    this.processId = processId;
    this.cancel();
    this.entries.set([]);
    this.decisions.set([]);
    this.load();
  }

  evaluate(entry: ReviewInboxEntry): void {
    this.selected.set(entry);
    this.justification.set('');
    this.exception.set(false);
    this.exceptionReason.set('');
    this.decisionError.set(null);
    this.drafts.set(entry.coveredRequiredSourceIds.map(requiredSourceId => ({
      requiredSourceId,
      outcome: 'ACCEPTED' as const,
      note: ''
    })));
  }

  cancel(): void {
    this.selected.set(null);
    this.drafts.set([]);
    this.decisionError.set(null);
  }

  setOutcome(draft: CoverageOutcomeDraft, outcome: ReviewOutcomeCommand['outcome']): void {
    this.drafts.update(items => items.map(item => item === draft ? {...item, outcome} : item));
  }

  setNote(draft: CoverageOutcomeDraft, note: string): void {
    this.drafts.update(items => items.map(item => item === draft ? {...item, note} : item));
  }

  record(): void {
    if (this.deciding()) return;
    const entry = this.selected();
    if (!entry) return;
    const processId = this.processId;
    if (this.justification().trim().length < 10) {
      this.decisionError.set('La justificación global requiere al menos 10 caracteres con fundamento.');
      return;
    }
    const outcomes: ReviewOutcomeCommand[] = this.drafts().map(draft => ({
      requiredSourceId: draft.requiredSourceId,
      outcome: draft.outcome,
      note: draft.outcome === 'ACCEPTED' ? '' : draft.note.trim()
    }));
    if (outcomes.some(outcome => outcome.outcome !== 'ACCEPTED' && outcome.note.length < 10)) {
      this.decisionError.set('Cada observación o rechazo necesita un fundamento de al menos 10 caracteres.');
      return;
    }
    if (this.exception() && this.exceptionReason().trim().length < 10) {
      this.decisionError.set('La excepción de autorrevisión requiere un motivo auditado.');
      return;
    }
    this.deciding.set(true);
    this.decisionError.set(null);
    this.api.decide(entry.versionId, {
      selfReviewException: this.exception(),
      exceptionReason: this.exception() ? this.exceptionReason().trim() : null,
      justification: this.justification().trim(),
      outcomes
    }, '"0"').pipe(finalize(() => this.deciding.set(false))).subscribe({
      next: () => {
        this.notifications.success('Decisión registrada', 'La revisión documental se guardó con sus fundamentos.');
        if (this.processId !== processId) return;
        if (this.selected() === entry) this.cancel();
        this.load();
      },
      error: () => {
        this.notifications.error('No se pudo registrar la decisión', 'Verifique la revisión vigente y sus permisos antes de reintentar.');
      }
    });
  }

  private load(): void {
    this.listRequest?.unsubscribe();
    const processId = this.processId;
    this.error.set(null);
    this.loading.set(Boolean(processId));
    if (!processId) return;
    let errorMessage = 'No fue posible consultar el historial de decisiones.';
    this.listRequest = this.api.history(processId).pipe(
      switchMap(decisions => {
        this.decisions.set(decisions);
        errorMessage = 'No fue posible consultar la bandeja del revisor.';
        return this.api.inbox(processId);
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: entries => this.entries.set(entries),
      error: () => this.error.set(errorMessage)
    });
  }
}
