import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, ViewEncapsulation, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { AccessApi } from '../data-access/access-api.service';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';
import {environment} from '../../../../environments/environment';
import { ConflictExceptionCommand, PILOT_CONFLICT_POLICY_ID } from '../data-access/access.models';
import {CONFLICT_POLICY_OPTIONS} from '../../../core/config/conflict-policy-options';
import {focusFirstInvalidField} from '../../../shared/forms/focus-first-invalid-field';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';

@Component({
  selector: 'sec-conflict-exceptions',
  standalone: true,
  providers: [EntityNamesService],
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  templateUrl: './conflict-exceptions.page.html',
  styleUrl: './conflict-exceptions.page.scss'
})
export class ConflictExceptionsPageComponent {
  readonly policies = inject(CONFLICT_POLICY_OPTIONS);
  readonly names = inject(EntityNamesService);
  private readonly fb = inject(FormBuilder);
  private readonly api = inject(AccessApi);
  private readonly notifications = inject(NotificationService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly changeDetector = inject(ChangeDetectorRef);

  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);
  readonly createdId = signal<string | null>(null);
  readonly validationTarget = signal<'indicatorId' | 'validTo' | null>(null);
  readonly form = this.fb.nonNullable.group({
    policyId: [environment.demonstration ? PILOT_CONFLICT_POLICY_ID : '', Validators.required],
    targetUserId: ['', Validators.required],
    careerId: ['', Validators.required],
    processId: [''],
    indicatorId: [''],
    justification: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(1000)]],
    validFrom: [localDateTime(new Date()), Validators.required],
    validTo: [localDateTime(new Date(Date.now() + 86_400_000)), Validators.required]
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.validationTarget()) {
        this.validationTarget.set(null);
        this.error.set(null);
      }
    });
  }

  availableProcesses() { return this.names.processes().filter(item => item.careerId === this.form.controls.careerId.value); }
  availableIndicators() { return this.availableProcesses().find(item => item.id === this.form.controls.processId.value)?.indicators ?? []; }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      focusFirstInvalidField(this.host.nativeElement, this.changeDetector, 'form');
      return;
    }
    const raw = this.form.getRawValue();
    const processId = emptyToNull(raw.processId);
    const indicatorId = emptyToNull(raw.indicatorId);
    if (indicatorId && !processId) {
      this.error.set('El indicador requiere un proceso.');
      this.validationTarget.set('indicatorId');
      focusFirstInvalidField(this.host.nativeElement, this.changeDetector, 'form');
      return;
    }
    const validFrom = new Date(raw.validFrom);
    const validTo = new Date(raw.validTo);
    if (validTo <= validFrom) {
      this.error.set('La vigencia final debe ser posterior a la inicial.');
      this.validationTarget.set('validTo');
      focusFirstInvalidField(this.host.nativeElement, this.changeDetector, 'form');
      return;
    }
    const command: ConflictExceptionCommand = {
      policyId: raw.policyId,
      targetUserId: raw.targetUserId,
      careerId: raw.careerId,
      processId,
      indicatorId,
      justification: raw.justification,
      validFrom: validFrom.toISOString(),
      validTo: validTo.toISOString()
    };
    this.submitting.set(true);
    this.error.set(null);
    this.createdId.set(null);
    this.api.createConflictException(command).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: (resource) => {
        this.createdId.set(resource.id);
        this.notifications.success('Excepción registrada', 'La excepción temporal se guardó con su ámbito y vigencia.');
        this.form.patchValue({justification: ''});
      },
      error: () => this.notifications.error('No se pudo registrar la excepción', 'Revise sus permisos, el ámbito y la vigencia antes de reintentar.')
    });
  }
}

function emptyToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function localDateTime(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
