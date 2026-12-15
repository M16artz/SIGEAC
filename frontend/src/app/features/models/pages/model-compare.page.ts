import {ChangeDetectionStrategy, Component, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {finalize} from 'rxjs';
import {ModelApi} from '../data-access/model-api.service';
import {ModelComparison} from '../data-access/model.models';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';

@Component({
  selector: 'sec-model-compare',
  standalone: true,
  imports: [FormsModule, DisplayLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page">
      <header class="sigeac-page-header">
        <span class="sigeac-badge">Modelos</span>
        <h2>Comparar versiones</h2>
        <p>Identifique los cambios entre dos versiones del modelo de evaluación.</p>
      </header>
      <section class="sigeac-page-body" [attr.aria-busy]="loading()">
        <div class="sigeac-form-layout">
          <div class="sigeac-form-grid">
            <div class="sigeac-form-field">
              <label for="compare-from">Desde</label>
              <input id="compare-from" name="compareFrom" [(ngModel)]="from" autocomplete="off">
            </div>
            <div class="sigeac-form-field">
              <label for="compare-to">Hasta</label>
              <input id="compare-to" name="compareTo" [(ngModel)]="to" autocomplete="off">
            </div>
            <div class="sigeac-form-actions">
              <button type="button" [disabled]="loading()" (click)="compare()">
                {{ loading() ? 'Comparando…' : 'Comparar' }}
              </button>
            </div>
          </div>
        </div>
        @if (error()) { <p role="alert">{{error()}}</p> }
        @if (loading()) {
          <p role="status">Comparando las versiones seleccionadas…</p>
        } @else if (!searched()) {
          <p role="status">Indique las dos versiones y consulte sus diferencias.</p>
        } @else if (result(); as comparison) {
          @if (comparison.changes.length === 0) {
            <p role="status">No se encontraron diferencias entre las versiones seleccionadas.</p>
          } @else {
            <ul>
              @for (c of comparison.changes; track c.key) {
                <li>{{c.kind | displayLabel}} · {{c.to?.name ?? c.from?.name ?? 'Denominación no disponible'}}</li>
              }
            </ul>
          }
        }
      </section>
    </div>
  `
})
export class ModelComparePage {
  from = '';
  to = '';
  readonly result = signal<ModelComparison | null>(null);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal('');

  constructor(private readonly api: ModelApi) {}

  compare(): void {
    const from = this.from.trim();
    const to = this.to.trim();
    this.error.set('');
    this.result.set(null);
    this.searched.set(false);
    if (!from || !to) {
      this.error.set('Indique las dos versiones que desea comparar.');
      return;
    }
    if (from === to) {
      this.error.set('Seleccione dos versiones distintas.');
      return;
    }
    this.loading.set(true);
    this.api.compare(from, to).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (value) => {
        this.result.set(value);
        this.searched.set(true);
      },
      error: () => this.error.set('No fue posible comparar las versiones autorizadas.')
    });
  }
}
