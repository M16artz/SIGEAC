import {ChangeDetectionStrategy, Component, inject, signal} from '@angular/core';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {FormsModule} from '@angular/forms';
import {finalize} from 'rxjs';
import {ModelApi} from '../data-access/model-api.service';
import {ModelVersion} from '../data-access/model.models';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';

@Component({
  selector: 'sec-model-history',
  standalone: true,
  imports: [FormsModule, DisplayLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page">
      <header class="sigeac-page-header">
        <span class="sigeac-badge">Modelos</span>
        <h2>Historial de versiones</h2>
        <p>Consulte las versiones conservadas de cada modelo de evaluación.</p>
      </header>
      <section class="sigeac-page-body" [attr.aria-busy]="loading()">
        <div class="sigeac-form-search">
          <div class="sigeac-form-field">
            <label for="history-model">Modelo</label>
            <input id="history-model" name="historyModel" [(ngModel)]="modelId" autocomplete="off">
          </div>
          <button type="button" (click)="load()" [disabled]="loading()">
            {{ loading() ? 'Consultando…' : 'Consultar' }}
          </button>
        </div>
        @if (error()) { <p role="alert">{{error()}}</p> }
        @if (loading()) {
          <p role="status">Consultando el historial autorizado…</p>
        } @else if (!searched()) {
          <p role="status">Indique el identificador del modelo y consulte su historial.</p>
        } @else if (versions().length === 0) {
          <p role="status">No hay versiones registradas para el modelo consultado.</p>
        } @else {
          <ol>
            @for (v of versions(); track v.id) {
              <li>
                v{{v.versionNumber}} · {{v.status | displayLabel}} · fuente: {{v.source}}
                @if (v.status !== 'DRAFT') {
                  <button type="button" [disabled]="loading()" (click)="successor(v)">
                    Crear sucesora de v{{v.versionNumber}}
                  </button>
                }
              </li>
            }
          </ol>
        }
      </section>
    </div>
  `
})
export class ModelHistoryPage {
  private readonly notifications = inject(NotificationService);
  modelId = '';
  readonly versions = signal<readonly ModelVersion[]>([]);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal('');

  constructor(private readonly api: ModelApi) {}

  load(): void {
    const modelId = this.modelId.trim();
    this.error.set('');
    this.versions.set([]);
    this.searched.set(false);
    if (!modelId) {
      this.error.set('Indique el identificador del modelo.');
      return;
    }
    this.loading.set(true);
    this.api.configuredVersions(modelId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: versions => {
        this.versions.set(versions);
        this.searched.set(true);
      },
      error: () => this.error.set('No fue posible consultar el historial autorizado.')
    });
  }

  successor(version: ModelVersion): void {
    this.error.set('');
    this.loading.set(true);
    const request = version.configuration ? this.api.configuredSuccessor(version.id) : this.api.successor(version.id);
    request.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.notifications.success('Nueva versión creada', 'La versión anterior permanece conservada.');
        this.load();
      },
      error: () => this.notifications.error('No se pudo crear la nueva versión',
        'Revise sus permisos y el estado de la versión actual.')
    });
  }
}
