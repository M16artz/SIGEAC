import {ChangeDetectionStrategy, Component, DestroyRef, Input, OnChanges, OnInit, SimpleChanges, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {ProcessApi, ProcessView} from '../../processes/data-access/process-api.service';
import {EvidenceApi} from '../data-access/evidence-api.service';
import {EvidenceView} from '../data-access/evidence.models';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {Subscription, finalize} from 'rxjs';

@Component({
  selector: 'sec-evidence-list',
  standalone: true,
  imports: [FormsModule, RouterLink, DisplayLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page sigeac-page--balanced">
    <header class="sigeac-page-header">
      <span class="sigeac-badge">Evidencias</span>
      <h2>Evidencias</h2>
      <p>Consulte las versiones y coberturas documentales de su ámbito vigente.</p>
    </header>
    <section class="sigeac-page-body" [attr.aria-busy]="loading()">
      <label for="evidence-process">Proceso</label>
      <select id="evidence-process" [ngModel]="processId" (ngModelChange)="selectProcess($event)">
        <option value="">Seleccione un proceso</option>
        @for (process of processes(); track process.id) {
          <option [value]="process.id">{{process.code}} · {{process.name}}</option>
        }
      </select>
      @if (processId) {
        <a routerLink="new" [queryParams]="{processId}">Nueva evidencia</a>
      }
      @if (error() ?? processesError(); as message) { <p role="alert">{{message}}</p> }
      @if (loading()) {
        <p role="status">Cargando evidencias del proceso…</p>
      } @else if (!processId) {
        <p role="status">Seleccione un proceso para consultar sus evidencias.</p>
      } @else if (items().length === 0) {
        <p role="status">No hay evidencias en el proceso seleccionado.</p>
      } @else if (items().length > 0) {
        <div class="sigeac-table-scroll" tabindex="0" role="region" aria-label="Evidencias del proceso">
        <table class="sigeac-table-layout sigeac-table-layout--evidence">
          <caption>Evidencias visibles en su ámbito vigente</caption>
          <thead><tr><th scope="col">Título</th><th scope="col">Versión</th><th scope="col">Estado</th><th scope="col">Acciones</th></tr></thead>
          <tbody>
            @for (item of items(); track item.id) {
              <tr>
                <td>{{item.latestVersion.title}}</td>
                <td>{{item.latestRevisionNumber}}</td>
                <td>{{item.latestVersion.status | displayLabel}}</td>
                <td><div class="sigeac-table-actions"><a class="sigeac-btn sigeac-btn--warning-soft sigeac-btn--sm" [routerLink]="['versions', item.latestVersion.id, 'edit']">Editar</a>
                  <a class="sigeac-btn sigeac-btn--success-soft sigeac-btn--sm" [routerLink]="['versions', item.latestVersion.id]">Cobertura</a>
                  <a class="sigeac-btn sigeac-btn--success-soft sigeac-btn--sm" [routerLink]="['versions', item.latestVersion.id, 'history']">Historial</a></div></td>
              </tr>
            }
          </tbody>
        </table>
        </div>
      }
    </section>
    </div>
  `
})
export class EvidenceListPage implements OnInit, OnChanges {
  @Input() processId = '';
  private readonly api = inject(EvidenceApi);
  private readonly processApi = inject(ProcessApi);
  private readonly destroyRef = inject(DestroyRef);
  private listRequest?: Subscription;
  private selectionChanged = false;
  readonly processes = signal<readonly ProcessView[]>([]);
  readonly items = signal<readonly EvidenceView[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly processesError = signal<string | null>(null);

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

  selectProcess(processId: string): void {
    this.selectionChanged = true;
    this.processId = processId;
    this.load();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const change = changes['processId'];
    if (change && !change.firstChange) this.selectProcess(this.processId);
  }

  private load(): void {
    this.listRequest?.unsubscribe();
    this.items.set([]);
    this.error.set(null);
    this.loading.set(Boolean(this.processId));
    if (!this.processId) return;
    this.listRequest = this.api.list(this.processId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: page => this.items.set(page.items),
      error: () => this.error.set('No fue posible consultar las evidencias.')
    });
  }
}
