import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ModelApi } from '../data-access/model-api.service';
import { AuditEventView } from '../../access/data-access/access.models';
import { AuditEventsTableComponent } from '../../../shared/ui/audit-events-table.component';
import { userErrorMessage } from '../../../shared/labels/user-error-message';

@Component({
  selector: 'sec-model-audit',
  standalone: true,
  imports: [FormsModule, AuditEventsTableComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page">
      <header class="sigeac-page-header">
        <span class="sigeac-badge">Modelos</span>
        <h2>Auditoría de modelos</h2>
        <p>Consulte los eventos registrados de los modelos y sus versiones.</p>
      </header>
      <section class="sigeac-page-body" [attr.aria-busy]="loading()">
        <div class="sigeac-form-search">
          <div class="sigeac-form-field">
            <label for="audit-version">Versión del modelo</label>
            <input id="audit-version" name="auditVersion" [(ngModel)]="versionId" [readOnly]="loading()" placeholder="Todas las versiones">
          </div>
          <button type="button" (click)="load()" [disabled]="loading()">
            {{ loading() ? 'Consultando…' : error() ? 'Reintentar' : 'Consultar' }}
          </button>
        </div>
        <p class="sigeac-help">El filtro por versión es opcional.</p>

        <p role="alert" [class.sr-only]="!error()">{{error()}}</p>
        @if (!error()) {
          @if (loading()) {
            <p>Consultando los eventos de auditoría…</p>
          } @else if (events(); as results) {
            @if (results.length === 0) {
              <p role="status">No hay eventos de auditoría para el filtro seleccionado.</p>
            } @else {
              <sec-audit-events-table [events]="results" />
            }
          } @else {
            <p role="status">Consulte la auditoría de modelos para ver los eventos registrados.</p>
          }
        }
      </section>
    </div>
  `
})
export class ModelAuditPage {
  private readonly destroyRef = inject(DestroyRef);
  versionId = '';
  readonly events = signal<readonly AuditEventView[] | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  constructor(private readonly api: ModelApi) {}

  load(): void {
    if (this.loading()) return;
    this.error.set('');
    this.events.set(null);
    this.loading.set(true);
    this.api.audit(this.versionId.trim() || undefined)
      .pipe(takeUntilDestroyed(this.destroyRef), finalize(() => this.loading.set(false)))
      .subscribe({
        next: value => this.events.set(value.items),
        error: (failure: unknown) => this.error.set(failure instanceof HttpErrorResponse && failure.status === 0
          ? 'No se pudo conectar con el servidor. Revise su conexión e intente nuevamente.'
          : userErrorMessage(failure, 'No fue posible consultar la auditoría de modelos.'))
      });
  }
}
