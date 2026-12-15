import {ChangeDetectionStrategy, Component, OnInit, inject, signal} from '@angular/core';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {finalize} from 'rxjs';
import {ProcessApi, ProcessView} from '../data-access/process-api.service';
import {Career, CareerApi} from '../../careers/data-access/career-api.service';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {environment} from '../../../../environments/environment';

@Component({
  selector: 'sec-process-create',
  standalone: true,
  imports: [FormsModule, RouterLink, DisplayLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page sigeac-page--balanced">
    <header class="sigeac-page-header">
      <span class="sigeac-badge">Procesos</span>
      <h2>Procesos de autoevaluación</h2>
      <p>Consulte los procesos de su ámbito y prepare nuevos ciclos de autoevaluación.</p>
    </header>
    <section class="sigeac-page-body" [attr.aria-busy]="loading()">
    @if (loading()) {
      <p role="status">Cargando procesos visibles…</p>
    } @else if (processes().length > 0) {
      <div class="sigeac-table-scroll" tabindex="0" role="region" aria-label="Procesos visibles">
      <table class="sigeac-table-layout sigeac-table-layout--processes">
        <caption>Procesos visibles en su ámbito</caption>
        <thead><tr><th scope="col">Código</th><th scope="col">Nombre</th><th scope="col">Estado</th><th scope="col">Acción</th></tr></thead>
        <tbody>
          @for (item of processes(); track item.id) {
            <tr><td>{{item.code}}</td><td>{{item.name}}</td><td>{{item.state | displayLabel}}</td>
              <td><a class="sigeac-btn sigeac-btn--success-soft sigeac-btn--sm" [routerLink]="[item.id]">Abrir</a></td></tr>
          }
        </tbody>
      </table>
      </div>
    } @else {
      <p role="status">No hay procesos visibles en su ámbito.</p>
    }

    <h3>Crear proceso</h3>
    <p>La versión publicada se fijará al activar.</p>
    <form (ngSubmit)="create()" class="sigeac-form-layout" [attr.aria-busy]="creating()">
      <div class="sigeac-form-grid">
        <div class="sigeac-form-search sigeac-form-wide">
          <div class="sigeac-form-field"><label for="career-query">Buscar carrera activa</label><input id="career-query" [(ngModel)]="careerQuery" name="careerQuery" maxlength="300"></div>
          <button type="button" [disabled]="careersLoading()" (click)="loadCareers()">Buscar carreras activas</button>
        </div>
        <div class="sigeac-form-field"><label for="career">Carrera</label><select id="career" [(ngModel)]="careerId" name="career" required><option value="">Seleccione una carrera</option>@for(career of careers();track career.id){<option [value]="career.id">{{career.data.code}} · {{career.data.name}}</option>}</select></div>
        <div class="sigeac-form-field"><label for="code">Código</label><input id="code" [(ngModel)]="code" name="code" required></div>
        <div class="sigeac-form-field sigeac-form-wide"><label for="name">Denominación</label><input id="name" [(ngModel)]="name" name="name" required></div>
        <div class="sigeac-form-field"><label for="start">Inicio</label><input id="start" type="date" [(ngModel)]="start" name="start" required></div>
        <div class="sigeac-form-field"><label for="end">Fin</label><input id="end" type="date" [(ngModel)]="end" name="end" required></div>
        <div class="sigeac-form-field"><label for="model">Versión publicada</label><input id="model" [(ngModel)]="modelVersionId" name="model" required></div>
        <div class="sigeac-form-actions"><button type="submit" [disabled]="creating() || !careerId">{{ creating() ? 'Creando proceso…' : 'Crear proceso en preparación' }}</button></div>
      </div>
    </form>
    @if (careersLoading()) {
      <p role="status">Cargando carreras activas…</p>
    } @else if (careers().length === 0) {
      <p role="status">No hay carreras activas disponibles para su ámbito.</p>
    }
    @if (created(); as process) {
      <p role="status">{{process.code}} · {{process.state | displayLabel}} · modelo v{{process.modelVersionNumber}}</p>
      <a [routerLink]="[process.id]">Administrar proceso</a>
    }
    @if (error()) { <p role="alert">{{error()}}</p> }
    </section>
    </div>
  `
})
export class ProcessCreatePage implements OnInit {
  private readonly notifications = inject(NotificationService);
  careerId = '';
  careerQuery = '';
  readonly careers = signal<readonly Career[]>([]);
  code = environment.demonstration ? 'PROC-SYN-1' : '';
  name = environment.demonstration ? 'Proceso sintético' : '';
  start = '2026-01-01';
  end = '2026-12-31';
  modelVersionId = '';
  readonly processes = signal<readonly ProcessView[]>([]);
  readonly loading = signal(false);
  readonly creating = signal(false);
  readonly careersLoading = signal(false);
  readonly created = signal<ProcessView | null>(null);
  readonly error = signal('');

  constructor(private readonly api: ProcessApi,private readonly catalog: CareerApi) {}

  ngOnInit(): void { this.load(); this.loadCareers(); }

  loadCareers(): void {
    this.careersLoading.set(true);
    this.catalog.careers(0,this.careerQuery,'ACTIVE',100)
      .pipe(finalize(() => this.careersLoading.set(false)))
      .subscribe({
        next: result => this.careers.set(result.items.filter(value => !value.classificationPending)),
        error: () => this.error.set('No fue posible consultar las carreras autorizadas.')
      });
  }

  load(): void {
    this.loading.set(true);
    this.api.list().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: processes => this.processes.set(processes),
      error: () => this.error.set('No fue posible consultar los procesos.')
    });
  }

  create(): void {
    if (this.creating()) return;
    this.creating.set(true);
    this.api.create({
      careerId: this.careerId, code: this.code, name: this.name,
      periodStart: this.start, periodEnd: this.end, modelVersionId: this.modelVersionId
    }).pipe(finalize(() => this.creating.set(false))).subscribe({
      next: process => { this.created.set(process); this.notifications.success('Proceso creado', 'El proceso está disponible para preparar su planificación.'); this.load(); },
      error: () => this.notifications.error('No se pudo crear el proceso', 'Revise los datos, las fechas y sus permisos.')
    });
  }
}
