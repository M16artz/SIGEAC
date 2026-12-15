import {ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {Observable, finalize, forkJoin} from 'rxjs';
import {ProcessActivity, ProcessApi, ProcessAssignment, ProcessTeam, ProcessView, TeamMembership} from '../data-access/process-api.service';
import {ProcessStateControls} from '../ui/process-state-controls.component';
import {AccessSessionService} from '../../access/data-access/access-session.service';
import {DisplayLabelPipe} from '../../../shared/labels/display-label.pipe';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';
import {PersonPickerComponent} from '../../../shared/labels/person-picker.component';
import {AccessApi} from '../../access/data-access/access-api.service';
import {AssignmentView} from '../../access/data-access/access.models';

@Component({
  selector: 'sec-process-planning',
  standalone: true,
  providers: [EntityNamesService],
  imports: [FormsModule, RouterLink, ProcessStateControls, DisplayLabelPipe, PersonPickerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sigeac-page sigeac-page--balanced">
    <header class="sigeac-page-header">
      <span class="sigeac-badge">Procesos</span>
      <h2>Autorizacion y planificacion del proceso</h2>
      <p>Organice equipos, responsabilidades, actividades y plazos del proceso.</p>
    </header>
    <section class="sigeac-page-body" [attr.aria-busy]="loading()">
    <p><a routerLink="/processes">Volver a procesos</a></p>
    @if (loading()) { <p role="status">Consultando la planificación del proceso…</p> }
    @if (error()) { <p role="alert">{{error()}}</p> }
    @if (!loading() && !process() && !error()) {
      <p role="status">No fue posible encontrar el proceso solicitado.</p>
    }
    @if (process(); as current) {
      <p><strong>{{current.code}} - {{current.name}}</strong> ({{current.state | displayLabel}})</p>
      <p>Modelo fijado v{{current.modelVersionNumber}}. El proceso no puede iniciar sin autorizacion competente registrada.</p>
      <sec-process-state-controls [process]="current" (changed)="process.set($event); refresh($event)" />

      <section>
        <h3>Equipos de trabajo</h3>
        @if (current.state === 'PREPARATION' || current.state === 'ACTIVE') {
          <form (ngSubmit)="createTeam()" class="sigeac-form-layout">
            <div class="sigeac-form-grid">
            <div class="sigeac-form-field"><label for="team-name">Nombre del equipo</label><input id="team-name" name="teamName" [(ngModel)]="teamName" required maxlength="300"></div>
            <div class="sigeac-form-field"><label for="team-role">Rol en el proceso</label><input id="team-role" name="teamRole" [(ngModel)]="teamRole" required maxlength="100"></div>
            <div class="sigeac-form-field"><label for="team-from">Desde</label><input id="team-from" type="datetime-local" name="teamFrom" [(ngModel)]="teamFrom" required></div>
            <div class="sigeac-form-field"><label for="team-until">Hasta</label><input id="team-until" type="datetime-local" name="teamUntil" [(ngModel)]="teamUntil" required></div>
            <div class="sigeac-form-actions"><button [disabled]="busy()">Crear equipo</button></div>
            </div>
          </form>
        }
        @if (teams().length === 0) {
          <p role="status">No hay equipos de trabajo registrados para este proceso.</p>
        } @else {
        <ul>@for (team of teams(); track team.id) {
          <li>{{team.name}} - {{team.processRole | displayLabel}} ({{team.validFrom}} a {{team.validUntil}})
            <ul>@for (member of memberships()[team.id] ?? []; track member.id) {
              <li>{{names.user(member.userId)}} ({{member.validFrom}} a {{member.validUntil}})</li>
            }</ul>
          </li>
        }</ul>
        }
        @if (current.state === 'PREPARATION' || current.state === 'ACTIVE') {
          <form (ngSubmit)="addMember()" class="sigeac-form-layout">
            <div class="sigeac-form-grid">
            <h4>Agregar integrante individual</h4>
            <div class="sigeac-form-field"><label for="member-team">Equipo</label><select id="member-team" name="memberTeam" [(ngModel)]="memberTeam" required>
              <option value="">Seleccione un equipo</option>@for (team of teams(); track team.id) {<option [value]="team.id">{{team.name}}</option>}
            </select></div>
            <div class="sigeac-form-field"><label for="member-user">Persona</label><sec-person-picker controlId="member-user" [value]="memberUser" (valueChange)="selectMember($event)" /></div>
            <div class="sigeac-form-field sigeac-form-wide"><label for="member-role">Función del integrante</label>
            <select id="member-role" name="memberRole" [(ngModel)]="memberRole" [required]="!memberRole"><option value="">Seleccione una función</option>
              @for (role of memberRoles(); track role.id) {<option [value]="role.id">{{(role.roleName || role.roleCode) | displayLabel}} · {{names.career(role.careerId)}}</option>}
            </select>
            @if (memberRoles().length === 0) {<details><summary>Usar una referencia de designación autorizada</summary><label for="member-role-reference">Referencia de la designación</label><input id="member-role-reference" name="memberRoleReference" [(ngModel)]="memberRole"></details>}
            </div>
            <div class="sigeac-form-field"><label for="member-from">Desde</label><input id="member-from" type="datetime-local" name="memberFrom" [(ngModel)]="memberFrom" required></div>
            <div class="sigeac-form-field"><label for="member-until">Hasta</label><input id="member-until" type="datetime-local" name="memberUntil" [(ngModel)]="memberUntil" required></div>
            <div class="sigeac-form-actions"><button [disabled]="busy() || !memberTeam">Agregar integrante</button></div>
            </div>
          </form>
        }
      </section>

      <section>
        <h3>Asignaciones de responsabilidad</h3>
        @if (current.indicators.length === 0) {
          <p role="status">El proceso no tiene indicadores configurados; no es posible crear asignaciones.</p>
        }
        @if (current.state === 'ACTIVE') {
          <form (ngSubmit)="assign()" class="sigeac-form-layout">
            <div class="sigeac-form-grid">
            <div class="sigeac-form-field"><label for="assign-indicator">Indicador</label><select id="assign-indicator" name="assignIndicator" [(ngModel)]="assignIndicator" required>
              <option value="">Seleccione un indicador</option>@for (i of current.indicators; track i.id) {<option [value]="i.id">{{i.code}} - {{i.name}}</option>}
            </select></div>
            <div class="sigeac-form-field"><label for="assign-subject">Asignar a</label><select id="assign-subject" name="assignSubject" [(ngModel)]="assignSubject">
              <option value="PERSON">Persona</option><option value="TEAM">Equipo</option>
            </select></div>
            @if (assignSubject === 'PERSON') {<div class="sigeac-form-field"><label for="assign-identity">Persona</label><sec-person-picker controlId="assign-identity" [(value)]="assignIdentity" /></div>}
            @else {<div class="sigeac-form-field"><label for="assign-team">Equipo</label><select id="assign-team" name="assignTeam" [(ngModel)]="assignTeam" required><option value="">Seleccione un equipo</option>@for (team of teams(); track team.id) {<option [value]="team.id">{{team.name}}</option>}</select></div>}
            <div class="sigeac-form-field"><label for="assign-function">Función</label><select id="assign-function" name="assignFunction" [(ngModel)]="assignFunction"><option value="RESPONSIBLE">Responsable de evidencia</option><option value="REVIEWER">Revisor documental</option><option value="EVALUATOR">Evaluador académico</option></select></div>
            <div class="sigeac-form-field"><label for="assign-from">Desde</label><input id="assign-from" type="datetime-local" name="assignFrom" [(ngModel)]="assignFrom" required></div>
            <div class="sigeac-form-field"><label for="assign-until">Hasta</label><input id="assign-until" type="datetime-local" name="assignUntil" [(ngModel)]="assignUntil" required></div>
            <div class="sigeac-form-field sigeac-form-wide"><label for="assign-reason">Motivo</label><textarea id="assign-reason" name="assignReason" [(ngModel)]="assignReason" required maxlength="2000"></textarea></div>
            <div class="sigeac-form-actions"><button [disabled]="busy()">Asignar</button></div>
            </div>
          </form>
        } @else {<p>Las asignaciones requieren un proceso activo.</p>}
        @if (assignments().length === 0) {
          <p role="status">No hay asignaciones de responsabilidad registradas.</p>
        } @else {
        <ul>@for (a of assignments(); track a.id) {
          <li>{{a.function | displayLabel}} - {{indicatorName(a.indicatorId)}} - {{a.identityId ? names.user(a.identityId) : teamNameFor(a.teamId)}}</li>
        }</ul>
        }
      </section>

      <section>
        <h3>Actividades y plazos</h3>
        @if (current.indicators.length === 0) {
          <p role="status">El proceso no tiene indicadores configurados; no es posible crear actividades.</p>
        }
        @if (current.state === 'PREPARATION' || current.state === 'ACTIVE') {
          <form (ngSubmit)="saveActivity()" class="sigeac-form-layout">
            <div class="sigeac-form-grid">
            <div class="sigeac-form-field sigeac-form-wide"><label for="activity-title">Titulo</label><input id="activity-title" name="activityTitle" [(ngModel)]="activityTitle" required maxlength="300"></div>
            <div class="sigeac-form-field"><label for="activity-indicator">Indicador</label><select id="activity-indicator" name="activityIndicator" [(ngModel)]="activityIndicator" (ngModelChange)="activityAssignment = ''; activitySource = ''" required>
              <option value="">Seleccione un indicador</option>@for (i of current.indicators; track i.id) {<option [value]="i.id">{{i.code}} - {{i.name}}</option>}
            </select></div>
            <div class="sigeac-form-field"><label for="activity-assignment">Asignacion responsable</label><select id="activity-assignment" name="activityAssignment" [(ngModel)]="activityAssignment" required>
              <option value="">Seleccione una asignación</option>@for (a of activityAssignments(); track a.id) {<option [value]="a.id">{{a.function | displayLabel}} - {{indicatorName(a.indicatorId)}}</option>}
            </select></div>
            <div class="sigeac-form-field"><details><summary>Asociar una fuente requerida</summary><label for="activity-source">Referencia de la fuente</label>
            <input id="activity-source" name="activitySource" [(ngModel)]="activitySource"></details></div>
            <div class="sigeac-form-field"><label for="activity-due">Vencimiento</label><input id="activity-due" type="datetime-local" name="activityDue" [(ngModel)]="activityDue" required></div>
            <div class="sigeac-form-field"><label for="activity-dependencies">Actividades previas</label><select id="activity-dependencies" name="activityDependencies" multiple [ngModel]="dependencySelection()" (ngModelChange)="activityDependencies = $event.join(',')">@for (activity of activities(); track activity.id) {<option [value]="activity.id">{{activity.title}}</option>}</select></div>
            <div class="sigeac-form-field"><label for="activity-authority">Asignación autorizadora de la excepción</label><select id="activity-authority" name="activityAuthority" [(ngModel)]="activityAuthority"><option value="">Seleccione una asignación</option>@for (role of session.identity()?.assignments ?? []; track role.id) {<option [value]="role.id">{{(role.roleName || role.roleCode) | displayLabel}} · {{names.career(role.careerId)}}</option>}</select></div>
            <div class="sigeac-form-field sigeac-form-wide"><label for="activity-exception">Motivo de excepcion de plazo (si vence fuera del periodo)</label><textarea id="activity-exception" name="activityException" [(ngModel)]="activityException" maxlength="4000"></textarea></div>
            <div class="sigeac-form-field sigeac-form-wide"><label for="activity-basis">Fundamento de la excepcion</label><textarea id="activity-basis" name="activityBasis" [(ngModel)]="activityBasis" maxlength="4000"></textarea></div>
            <div class="sigeac-form-actions">
            <button [disabled]="busy()">{{editingActivity ? 'Actualizar actividad' : 'Crear actividad'}}</button>
            @if (editingActivity) {<button type="button" (click)="cancelEdit()">Cancelar edicion</button>}
            </div>
            </div>
          </form>
        }
        @if (activities().length === 0) {
          <p role="status">No hay actividades y plazos registrados.</p>
        } @else {
        <ul>@for (activity of activities(); track activity.id) {
          <li>{{activity.title}} - vence {{activity.dueAt}} - revision {{activity.revision}}
            @if (activity.dependencyIds.length) {<span> - depende de @for (dependency of activity.dependencyIds; track dependency; let last = $last) {<span>{{activityName(dependency)}}{{last ? '' : ', '}}</span>}</span>}
            @if (activity.deadlineExceptionReason) {<span> - excepcion de plazo autorizada</span>}
            @if (current.state === 'PREPARATION' || current.state === 'ACTIVE') {
              <button type="button" (click)="editActivity(activity)">Editar</button>
            }
          </li>
        }</ul>
        }
      </section>
    }
    </section>
    </div>
  `
})
export class ProcessPlanningPage implements OnInit {
  readonly names = inject(EntityNamesService);
  private readonly accessApi = inject(AccessApi);
  private readonly destroyRef = inject(DestroyRef);
  readonly memberRoles = signal<readonly AssignmentView[]>([]);
  selectMember(id: string): void {
    this.memberUser = id; this.memberRole = ''; this.memberRoles.set([]);
    if (id === this.session.identity()?.id) { this.memberRoles.set(this.session.identity()?.assignments ?? []); return; }
    if (this.names.users().some(user => user.id === id)) this.accessApi.listAssignments(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: roles => { if (this.memberUser === id) this.memberRoles.set(roles); }, error: () => {}
    });
  }
  dependencySelection(): string[] { return this.activityDependencies.split(',').map(id => id.trim()).filter(Boolean); }
  indicatorName(id: string): string { return this.process()?.indicators.find(item => item.id === id)?.name ?? 'Indicador no disponible'; }
  teamNameFor(id: string | null): string { return this.teams().find(item => item.id === id)?.name ?? 'Equipo no disponible'; }
  activityName(id: string): string { return this.activities().find(item => item.id === id)?.title ?? 'Actividad no disponible'; }
  private readonly notifications = inject(NotificationService);
  readonly process = signal<ProcessView | null>(null);
  readonly teams = signal<readonly ProcessTeam[]>([]);
  readonly assignments = signal<readonly ProcessAssignment[]>([]);
  readonly activities = signal<readonly ProcessActivity[]>([]);
  readonly memberships = signal<Record<string, readonly TeamMembership[]>>({});
  readonly loading = signal(true);
  readonly error = signal('');
  readonly busy = signal(false);
  teamName = ''; teamRole = ''; teamFrom = ''; teamUntil = '';
  memberTeam = ''; memberUser = ''; memberRole = ''; memberFrom = ''; memberUntil = '';
  assignIndicator = ''; assignSubject = 'PERSON'; assignIdentity = ''; assignTeam = '';
  assignFunction = 'RESPONSIBLE'; assignFrom = ''; assignUntil = ''; assignReason = '';
  activityTitle = ''; activityIndicator = ''; activityAssignment = ''; activityDue = '';
  activitySource = '';
  activityDependencies = ''; activityException = ''; activityAuthority = ''; activityBasis = '';
  editingActivity: ProcessActivity | null = null;
  private processId = '';

  constructor(private readonly api: ProcessApi, private readonly route: ActivatedRoute,
      readonly session: AccessSessionService) {}

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('processId');
    if (!id) { this.loading.set(false); this.error.set('No se indico el proceso.'); return; }
    this.processId = id;
    this.api.get(id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: process => this.loaded(process),
      error: () => this.error.set('No fue posible consultar el proceso.')
    });
  }

  refresh(process: ProcessView): void {
    forkJoin({teams: this.api.teams(process.id), assignments: this.api.assignments(process.id),
      activities: this.api.activities(process.id)}).subscribe({
      next: value => {
        this.teams.set(value.teams); this.assignments.set(value.assignments);
        this.activities.set(value.activities); this.loadMemberships(value.teams);
      },
      error: () => this.error.set('No fue posible consultar la planificacion del proceso.')
    });
  }

  createTeam(): void {
    const p = this.process();
    if (!p || !this.teamName.trim() || !this.teamRole.trim() || !this.validRange(this.teamFrom, this.teamUntil)) {
      this.error.set('Complete nombre, rol y un intervalo valido de vigencia del equipo.'); return;
    }
    this.run(this.api.createTeam(p, {name: this.teamName, processRole: this.teamRole,
      validFrom: new Date(this.teamFrom).toISOString(), validUntil: new Date(this.teamUntil).toISOString()}),
      'No fue posible crear el equipo. Verifique competencia, fechas y solapamientos.');
  }

  addMember(): void {
    const p = this.process();
    if (!p || !this.memberTeam || !this.memberUser.trim() || !this.memberRole || !this.validRange(this.memberFrom, this.memberUntil)) {
      this.error.set('Complete equipo, usuario, asignacion de rol y vigencia del integrante.'); return;
    }
    this.run(this.api.addMember(p, this.memberTeam, {userId: this.memberUser, roleAssignmentId: this.memberRole,
      validFrom: new Date(this.memberFrom).toISOString(), validUntil: new Date(this.memberUntil).toISOString()}),
      'No fue posible agregar el integrante. Verifique vigencia, equipo y competencia.');
  }

  assign(): void {
    const p = this.process();
    if (!p || !this.assignIndicator || !this.validRange(this.assignFrom, this.assignUntil) || !this.assignReason.trim()
        || (this.assignSubject === 'PERSON' ? !this.assignIdentity.trim() : !this.assignTeam)) {
      this.error.set('Complete indicador, sujeto, vigencia y motivo de la asignacion.'); return;
    }
    const command: Record<string, unknown> = {indicatorId: this.assignIndicator, function: this.assignFunction,
      validFrom: new Date(this.assignFrom).toISOString(), validTo: new Date(this.assignUntil).toISOString(),
      reason: this.assignReason};
    if (this.assignSubject === 'PERSON') command['identityId'] = this.assignIdentity;
    else command['teamId'] = this.assignTeam;
    this.run(this.api.assign(p, command), 'No fue posible asignar. Verifique que exactamente una persona o equipo quede asignado.');
  }

  activityAssignments(): readonly ProcessAssignment[] {
    return this.assignments().filter(a => a.indicatorId === this.activityIndicator && !a.revokedAt);
  }

  saveActivity(): void {
    const p = this.process();
    if (!p || !this.activityTitle.trim() || !this.activityIndicator
        || !this.activityAssignments().some(a => a.id === this.activityAssignment)
        || !Number.isFinite(new Date(this.activityDue).getTime())) {
      this.error.set('Complete titulo, indicador, asignacion y vencimiento de la actividad.'); return;
    }
    const command = {title: this.activityTitle, indicatorId: this.activityIndicator, requiredSourceId: this.activitySource.trim() || null,
      assignmentId: this.activityAssignment, dueAt: new Date(this.activityDue).toISOString(),
      dependencyIds: this.activityDependencies.split(',').map(value => value.trim()).filter(value => value.length > 0),
      exceptionReason: this.activityException.trim() || null,
      exceptionAuthorityAssignmentId: this.activityAuthority.trim() || null,
      exceptionLegalBasis: this.activityBasis.trim() || null};
    const request = this.editingActivity
      ? this.api.updateActivity(p, this.editingActivity.id, command)
      : this.api.createActivity(p, command);
    this.run(request, 'No fue posible guardar la actividad. Verifique plazos, dependencias y excepciones autorizadas.');
  }

  editActivity(activity: ProcessActivity): void {
    this.editingActivity = activity; this.activityTitle = activity.title;
    this.activityIndicator = activity.indicatorId; this.activityAssignment = activity.assignmentId;
    this.activityDue = this.toLocal(activity.dueAt);
    this.activitySource = activity.requiredSourceId ?? '';
    this.activityDependencies = activity.dependencyIds.join(', ');
    this.activityException = activity.deadlineExceptionReason ?? '';
    this.activityAuthority = activity.deadlineExceptionAuthorityAssignmentId ?? '';
    this.activityBasis = activity.deadlineExceptionLegalBasis ?? '';
  }

  cancelEdit(): void {
    this.editingActivity = null; this.activityTitle = ''; this.activityIndicator = '';
    this.activityAssignment = ''; this.activitySource = ''; this.activityDue = ''; this.activityDependencies = '';
    this.activityException = ''; this.activityAuthority = ''; this.activityBasis = '';
  }

  private loaded(process: ProcessView): void {
    this.process.set(process);
    this.teamFrom = this.toLocal(process.periodStart + 'T00:00:00Z');
    this.teamUntil = this.toLocal(process.periodEnd + 'T23:59:00Z');
    this.memberFrom = this.teamFrom; this.memberUntil = this.teamUntil;
    this.assignFrom = this.teamFrom; this.assignUntil = this.teamUntil;
    this.refresh(process);
  }

  private loadMemberships(teams: readonly ProcessTeam[]): void {
    if (!teams.length) { this.memberships.set({}); return; }
    forkJoin(teams.map(team => this.api.memberships(team.id))).subscribe({
      next: lists => this.memberships.set(Object.fromEntries(teams.map((team, index) => [team.id, lists[index]]))),
      error: () => this.error.set('No fue posible consultar los integrantes de los equipos.')
    });
  }

  private run(request: Observable<ProcessView>, message: string): void {
    if (this.busy()) return;
    this.busy.set(true); this.error.set('');
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: process => { this.process.set(process); this.notifications.success('Planificación actualizada', 'Los cambios del equipo, la asignación o la actividad se guardaron.'); this.refresh(process); this.cancelEdit(); },
      error: () => this.notifications.error('No se pudo actualizar la planificación', message)
    });
  }

  private validRange(from: string, until: string): boolean {
    const start = new Date(from), end = new Date(until);
    return Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && start < end;
  }

  private toLocal(value: string): string {
    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }
}
