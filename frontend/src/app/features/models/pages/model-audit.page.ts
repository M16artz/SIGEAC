import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ModelApi } from '../data-access/model-api.service';
import { AuditEventView } from '../../access/data-access/access.models';
import { AuditEventsTableComponent } from '../../../shared/ui/audit-events-table.component';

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
            <input id="audit-version" name="auditVersion" [(ngModel)]="versionId" placeholder="Todas las versiones">
          </div>
          <button type="button" (click)="load()" [disabled]="loading()">
            {{ loading() ? 'Consultando…' : 'Consultar' }}
          </button>
        </div>
        <p class="sigeac-help">El filtro por versión es opcional.</p>

        @if (error()) { <p role="alert">{{error()}}</p> }
        @if (loading()) {
          <p role="status">Consultando los eventos de auditoría…</p>
        } @else if (!searched()) {
          <p role="status">Consulte la auditoría de modelos para ver los eventos registrados.</p>
        } @else if (events().length === 0) {
          <p role="status">No hay eventos de auditoría para el filtro seleccionado.</p>
        } @else {
          <sec-audit-events-table [events]="events()" />
        }
      </section>
    </div>
  `
})
export class ModelAuditPage {
  versionId = '';
  readonly events = signal<readonly AuditEventView[]>([]);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal('');

  constructor(private readonly api: ModelApi) {}

  load(): void {
    this.error.set('');
    this.events.set([]);
    this.searched.set(false);
    this.loading.set(true);
    this.api.audit(this.versionId.trim() || undefined)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (value) => {
          this.events.set(value.items);
          this.searched.set(true);
        },
        error: () => this.error.set('No fue posible consultar la auditoría de modelos.')
      });
  }
}
