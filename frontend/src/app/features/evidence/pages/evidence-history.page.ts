import {ChangeDetectionStrategy, Component, OnInit, inject, signal} from '@angular/core';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {EMPTY, catchError, expand, finalize, map, toArray} from 'rxjs';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {EvidenceApi} from '../data-access/evidence-api.service';
import {EvidenceVersionView} from '../data-access/evidence.models';

@Component({
  selector: 'sec-evidence-history-page',
  standalone: true,
  imports: [RouterLink, DisplayLabelPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page">
      <header class="sigeac-page-header">
        <span class="sigeac-badge">Evidencias</span>
        <h2>Historial de versiones</h2>
        <p>Consulte la secuencia de versiones de la evidencia.</p>
      </header>
      <section class="sigeac-page-body" [attr.aria-busy]="loading() || working()">
        @if (versionId) {
          <p><a [routerLink]="['/evidence/versions', versionId]">Volver a la versión actual</a></p>
        }
        @if (error()) { <p role="alert">{{error()}}</p> }
        @if (loading()) {
          <p role="status">Consultando el historial de versiones…</p>
        } @else if (versions().length === 0) {
          <p role="status">No hay versiones disponibles para el historial.</p>
        } @else {
          <ol>
            @for (version of versions(); track version.id) {
              <li>
                <a [routerLink]="['/evidence/versions', version.id]">
                  Versión {{version.revisionNumber}} · {{version.title}}
                </a>
                <span> · {{version.status | displayLabel}}</span>
                @if (version.predecessorId === null || version.predecessorId === undefined) {
                  <span> · versión inicial</span>
                }
              </li>
            }
          </ol>
          <button type="button" [disabled]="loading() || working()" (click)="createSuccessor()">
            {{ working() ? 'Creando sucesora…' : 'Crear sucesora' }}
          </button>
        }
      </section>
    </div>
  `
})
export class EvidenceHistoryPage implements OnInit {
  private readonly api = inject(EvidenceApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);

  versionId = '';
  readonly versions = signal<readonly EvidenceVersionView[]>([]);
  readonly loading = signal(true);
  readonly working = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.versionId = this.route.snapshot.paramMap.get('versionId') ?? '';
    if (!this.versionId) {
      this.loading.set(false);
      this.error.set('Versión no especificada.');
      return;
    }
    this.load();
  }

  load(): void {
    this.error.set('');
    this.loading.set(true);
    this.api.getVersion(this.versionId).pipe(
      expand((resource) => resource.body.predecessorId
        ? this.api.getVersion(resource.body.predecessorId).pipe(catchError(() => EMPTY))
        : EMPTY),
      map((resource) => resource.body),
      toArray(),
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: (versions) => this.versions.set(versions),
      error: () => this.error.set('No fue posible consultar el historial de versiones.')
    });
  }

  createSuccessor(): void {
    if (this.working()) return;
    this.error.set('');
    this.working.set(true);
    this.api.createSuccessor(this.versionId).pipe(finalize(() => this.working.set(false))).subscribe({
      next: (created) => {
        this.notifications.success('Nueva versión creada', 'La versión anterior permanece conservada.');
        void this.router.navigate(['/evidence/versions', created.id, 'edit']);
      },
      error: () => this.error.set('No fue posible crear la versión sucesora. Revise el estado y sus permisos.')
    });
  }
}
