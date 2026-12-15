import {ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router, RouterLink} from '@angular/router';
import {EMPTY, Subscription, distinctUntilChanged, expand, finalize, map, switchMap, toArray} from 'rxjs';
import {AccessSessionService} from '../../access/data-access/access-session.service';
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
          <p><a [routerLink]="['/evidence/versions', versionId]">Volver a la versión consultada</a></p>
        }
        @if (error()) { <p role="alert">{{error()}}</p> }
        @if (loading()) {
          <p role="status">Consultando el historial de versiones…</p>
        } @else if (versions().length === 0 && !error()) {
          <p role="status">No hay versiones disponibles para el historial.</p>
        } @else if (versions().length > 0) {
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
          @if (canCreateSuccessor()) {
            <button type="button" [disabled]="loading() || working()" (click)="createSuccessor()">
              {{ working() ? 'Creando sucesora…' : 'Crear sucesora' }}
            </button>
          }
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
  private readonly session = inject(AccessSessionService);
  private readonly destroyRef = inject(DestroyRef);
  private loadingRequest?: Subscription;
  private successorRequest?: Subscription;

  versionId = '';
  readonly versions = signal<readonly EvidenceVersionView[]>([]);
  readonly loading = signal(true);
  readonly working = signal(false);
  readonly error = signal('');
  readonly canCreateSuccessor = computed(() => {
    const identity = this.session.identity();
    return this.versions()[0]?.status === 'SUBMITTED' && !!identity && !identity.technical
      && identity.assignments.some(assignment => assignment.roleCode === 'RESPONSIBLE');
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(
      map(params => params.get('versionId') ?? ''),
      distinctUntilChanged(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(versionId => {
      this.successorRequest?.unsubscribe();
      this.versionId = versionId;
      this.load();
    });
  }

  load(): void {
    this.loadingRequest?.unsubscribe();
    this.versions.set([]);
    this.error.set('');
    if (!this.versionId) {
      this.loading.set(false);
      this.error.set('Versión no especificada.');
      return;
    }
    this.loading.set(true);
    this.loadingRequest = this.api.getVersion(this.versionId).pipe(
      switchMap(resource => this.api.getEvidence(resource.body.evidenceId)),
      switchMap(evidence => this.api.getVersion(evidence.latestVersion.id)),
      expand((resource) => resource.body.predecessorId
        ? this.api.getVersion(resource.body.predecessorId)
        : EMPTY),
      map((resource) => resource.body),
      toArray(),
      finalize(() => this.loading.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (versions) => this.versions.set(versions),
      error: () => this.error.set('No fue posible consultar el historial de versiones.')
    });
  }

  createSuccessor(): void {
    if (this.loading() || this.working() || !this.canCreateSuccessor()) return;
    const source = this.versions()[0];
    this.error.set('');
    this.working.set(true);
    this.successorRequest = this.api.createSuccessor(source.id).pipe(
      finalize(() => this.working.set(false)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (created) => {
        this.versions.set([created, ...this.versions()]);
        this.notifications.success('Nueva versión creada', 'La versión anterior permanece conservada.');
        void this.router.navigate(['/evidence/versions', created.id, 'edit']);
      },
      error: () => this.error.set('No fue posible crear la versión sucesora. Revise el estado y sus permisos.')
    });
  }
}
