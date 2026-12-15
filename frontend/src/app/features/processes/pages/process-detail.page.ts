import {ChangeDetectionStrategy, Component, OnInit, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {finalize} from 'rxjs';
import {ProcessApi, ProcessView} from '../data-access/process-api.service';
import {ProcessStateControls} from '../ui/process-state-controls.component';
import {ProcessAssignmentForm} from '../ui/process-assignment-form.component';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';

@Component({
  selector: 'sec-process-detail',
  standalone: true,
  providers: [EntityNamesService],
  imports: [FormsModule, RouterLink, ProcessStateControls, ProcessAssignmentForm],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page">
    <header class="sigeac-page-header">
      <span class="sigeac-badge">Procesos</span>
      <h2>Detalle del proceso</h2>
      <p>Consulte el modelo, los indicadores y las asignaciones del proceso.</p>
    </header>
    <section class="sigeac-page-body">
    <p><a routerLink="/processes">Volver a procesos</a></p>
    @if (loading()) { <p role="status">Consultando el proceso…</p> }
    @if (error()) { <p role="alert">{{error()}}</p> }
    @if (!loading() && !process() && !error()) {
      <p role="status">No fue posible encontrar el proceso solicitado.</p>
    }
    @if (process(); as current) {
      <p><strong>{{current.code}} · {{current.name}}</strong></p>
      <p>Versión del modelo: {{current.modelVersionNumber}}</p>
      <ul>@for (indicator of current.indicators; track indicator.id) {
        <li>{{indicator.code}} · {{indicator.name}}</li>
      } @empty {
        <li>No hay indicadores configurados para este proceso.</li>
      }</ul>
      <p><a [routerLink]="['/processes', current.id, 'planning']">Autorizacion y planificacion</a></p>
      <p><a [routerLink]="['/processes', current.id, 'activities']">Consultar actividades</a></p>
      <sec-process-state-controls [process]="current" (changed)="process.set($event)" />
      <sec-process-assignment-form [process]="current" (changed)="process.set($event)" />
    }
    </section>
    </div>
  `
})
export class ProcessDetailPage implements OnInit {
  readonly process = signal<ProcessView | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor(private readonly api: ProcessApi, private readonly route: ActivatedRoute) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('processId');
    if (!id) { this.loading.set(false); this.error.set('No se indicó el proceso.'); return; }
    this.api.get(id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: process => this.process.set(process),
      error: () => this.error.set('No fue posible consultar el proceso.')
    });
  }
}
