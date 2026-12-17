import {HttpErrorResponse} from '@angular/common/http';
import {ChangeDetectionStrategy, Component, DestroyRef, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {finalize} from 'rxjs';
import {ModelApi} from '../data-access/model-api.service';
import {ModelComparison} from '../data-access/model.models';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {userErrorMessage} from '../../../shared/labels/user-error-message';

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
              <input id="compare-from" name="compareFrom" [(ngModel)]="from" [readOnly]="loading()" autocomplete="off">
            </div>
            <div class="sigeac-form-field">
              <label for="compare-to">Hasta</label>
              <input id="compare-to" name="compareTo" [(ngModel)]="to" [readOnly]="loading()" autocomplete="off">
            </div>
            <div class="sigeac-form-actions">
              <button type="button" [disabled]="loading()" (click)="compare()">
                {{ loading() ? 'Comparando…' : error() ? 'Reintentar' : 'Comparar' }}
              </button>
            </div>
          </div>
        </div>
        <p role="alert" [class.sr-only]="!error()">{{error()}}</p>
        @if (!error()) {
          @if (loading()) {
            <p>Comparando las versiones seleccionadas…</p>
          } @else if (changes(); as differences) {
            @if (differences.length === 0) {
              <p role="status">No se encontraron diferencias entre las versiones seleccionadas.</p>
            } @else {
              <ul>
                @for (c of differences; track c.key) {
                  <li>{{c.kind | displayLabel}} · {{c.to?.name ?? c.from?.name ?? 'Denominación no disponible'}}</li>
                }
              </ul>
            }
          } @else {
            <p role="status">Indique las dos versiones y consulte sus diferencias.</p>
          }
        }
      </section>
    </div>
  `
})
export class ModelComparePage {
  private readonly destroyRef = inject(DestroyRef);
  from = '';
  to = '';
  readonly changes = signal<ModelComparison['changes'] | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');

  constructor(private readonly api: ModelApi) {}

  compare(): void {
    if (this.loading()) return;
    const from = this.from.trim();
    const to = this.to.trim();
    this.error.set('');
    this.changes.set(null);
    if (!from || !to) {
      this.error.set('Indique las dos versiones que desea comparar.');
      return;
    }
    if (from === to) {
      this.error.set('Seleccione dos versiones distintas.');
      return;
    }
    this.loading.set(true);
    this.api.compare(from, to).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: value => this.changes.set(value.changes.filter(change => change.kind !== 'UNCHANGED')),
      error: (failure: unknown) => this.error.set(failure instanceof HttpErrorResponse && failure.status === 0
        ? 'No se pudo conectar con el servidor. Revise su conexión e intente nuevamente.'
        : userErrorMessage(failure, 'No fue posible comparar las versiones.'))
    });
  }
}
