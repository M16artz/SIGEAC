import {ChangeDetectionStrategy, Component, OnInit, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {finalize} from 'rxjs';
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
        <div class="sigeac-form-search">
          <div class="sigeac-form-field">
            <label for="evidence-audit-version">Identificador de la versión de evidencia</label>
            <input id="evidence-audit-version" name="auditVersion" [(ngModel)]="versionId" autocomplete="off">
          </div>
          <button type="button" (click)="load()" [disabled]="loading()">
            {{ loading() ? 'Consultando…' : 'Consultar' }}
          </button>
        </div>
        <p class="sigeac-help">El filtro por versión es opcional; sin filtro se muestran los eventos recientes de evidencia.</p>
        @if (error()) { <p role="alert">{{error()}}</p> }
        @if (loading()) {
          <p role="status">Consultando los eventos de auditoría de evidencias…</p>
        } @else if (events().length === 0) {
          <p role="status">No hay eventos de auditoría de evidencias para el filtro seleccionado.</p>
        } @else {
          <sec-audit-events-table [events]="events()" />
        }
      </section>
    </div>
  `
})
export class EvidenceAuditPage implements OnInit {
  private readonly api = inject(AccessApi);
  versionId = '';
  readonly events = signal<readonly AuditEventView[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.error.set('');
    this.events.set([]);
    this.loading.set(true);
    this.api.searchAudit({
      objectType: 'EVIDENCE_VERSION',
      objectId: this.versionId.trim() || undefined,
      page: 0,
      size: 50
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (page) => this.events.set(page.items),
      error: (failure: unknown) => this.error.set(
        userErrorMessage(failure, 'No fue posible consultar la auditoría de evidencias.'))
    });
  }
}
