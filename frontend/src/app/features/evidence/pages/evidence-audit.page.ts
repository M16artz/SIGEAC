import {HttpErrorResponse} from '@angular/common/http';
import {ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {Subscription, finalize} from 'rxjs';
import {ApiProblemError} from '../../../core/http/api-client';
import {AccessApi} from '../../access/data-access/access-api.service';
import {AuditEventView} from '../../access/data-access/access.models';
import {AuditEventsTableComponent} from '../../../shared/ui/audit-events-table.component';
import {userErrorMessage} from '../../../shared/labels/user-error-message';

@Component({
  selector: 'sec-evidence-audit-page',
  standalone: true,
  imports: [FormsModule, AuditEventsTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page">
      <header class="sigeac-page-header">
        <span class="sigeac-badge">Evidencias</span>
        <h2>Auditoría de evidencias</h2>
        <p>Consulte la trazabilidad de las versiones de evidencia documental.</p>
      </header>
      <section class="sigeac-page-body" [attr.aria-busy]="loading()">
        <search>
          <form class="sigeac-form-search" (ngSubmit)="search()">
            <div class="sigeac-form-field">
              <label for="evidence-audit-version">Identificador de la versión de evidencia</label>
              <input id="evidence-audit-version" name="auditVersion" [(ngModel)]="versionId" autocomplete="off">
            </div>
            <button type="submit" [disabled]="loading()">
              {{ loading() ? 'Consultando…' : 'Consultar' }}
            </button>
          </form>
        </search>
        <p class="sigeac-help">El filtro por versión es opcional; sin filtro se muestran los eventos recientes de evidencia.</p>
        @if (loading()) {
          <p role="status">Consultando los eventos de auditoría de evidencias…</p>
        } @else if (unavailable()) {
          <p role="alert">La consulta de auditoría de evidencias no está disponible en este momento. Intente nuevamente.</p>
          <button type="button" (click)="load(page())">Reintentar</button>
        } @else if (error()) {
          <p role="alert">{{error()}}</p>
          <button type="button" (click)="load(page())">Reintentar</button>
        } @else if (events().length === 0) {
          <p role="status">No hay eventos de auditoría de evidencias para el filtro seleccionado.</p>
        } @else {
          <sec-audit-events-table [events]="events()" />
        }
        @if (!loading() && !error() && !unavailable() && total() > 0) {
          <nav aria-label="Paginación de auditoría de evidencias">
            <p role="status">Página {{page() + 1}} de {{totalPages()}}. {{total()}} eventos.</p>
            <div class="sigeac-form-actions">
              <button type="button" (click)="load(page() - 1)" [disabled]="page() === 0">Anterior</button>
              <button type="button" (click)="load(page() + 1)" [disabled]="page() + 1 >= totalPages()">Siguiente</button>
            </div>
          </nav>
        }
      </section>
    </div>
  `
})
export class EvidenceAuditPage implements OnInit {
  private readonly api = inject(AccessApi);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;
  private appliedVersionId = '';
  versionId = '';
  readonly events = signal<readonly AuditEventView[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly unavailable = signal(false);
  readonly page = signal(0);
  readonly total = signal(0);
  readonly size = 50;
  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.size)));

  ngOnInit(): void {
    this.search();
  }

  search(): void {
    this.appliedVersionId = this.versionId.trim();
    this.load(0);
  }

  load(page: number): void {
    if (page < 0 || page >= this.totalPages()) return;
    this.request?.unsubscribe();
    this.error.set('');
    this.unavailable.set(false);
    this.events.set([]);
    this.page.set(page);
    this.loading.set(true);
    this.request = this.api.searchAudit({
      objectType: 'EVIDENCE_VERSION',
      objectId: this.appliedVersionId || undefined,
      page,
      size: this.size
    }).pipe(finalize(() => this.loading.set(false)), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.events.set(result.items);
        this.page.set(result.page);
        this.total.set(result.total);
      },
      error: (failure: unknown) => {
        const status = failure instanceof ApiProblemError ? failure.problem.status
          : failure instanceof HttpErrorResponse ? failure.status : null;
        if (status !== null && [0, 404, 501, 502, 503, 504].includes(status)) {
          this.unavailable.set(true);
        } else {
          this.error.set(userErrorMessage(failure, 'No fue posible consultar la auditoría de evidencias.'));
        }
      }
    });
  }
}
