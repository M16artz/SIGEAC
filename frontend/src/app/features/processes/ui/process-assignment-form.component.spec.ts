import {provideZonelessChangeDetection, signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {of} from 'rxjs';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {ProcessApi, ProcessView} from '../data-access/process-api.service';
import {EntityNamesService} from '../../../shared/labels/entity-names.service';
import {AccessSessionService} from '../../access/data-access/access-session.service';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {ProcessAssignmentForm} from './process-assignment-form.component';

describe('ProcessAssignmentForm', () => {
  const process: ProcessView = {
    id: 'proc-1', careerId: 'career-1', code: 'SI', name: 'Ingeniería', state: 'ACTIVE',
    periodStart: '2026-01-01', periodEnd: '2026-12-31',
    modelVersionId: 'mv-1', modelVersionNumber: 1, revision: 0,
    indicators: [{id: 'ind-1', code: 'IND', name: 'Indicador de prueba'}]
  };
  const api = {assign: vi.fn()};
  const notifications = {success: vi.fn(), error: vi.fn()};
  const names = {
    users: signal([{id: 'person-1', displayName: 'Persona autorizada', username: 'persona'}]),
    career: vi.fn(() => 'Carrera')
  };
  const session = {identity: signal({id: 'self-1', displayName: 'Sesión', technical: false, assignments: []})};

  beforeEach(() => {
    vi.clearAllMocks();
    api.assign.mockReturnValue(of(process));
    TestBed.configureTestingModule({
      imports: [ProcessAssignmentForm],
      providers: [
        provideZonelessChangeDetection(),
        {provide: ProcessApi, useValue: api},
        {provide: EntityNamesService, useValue: names},
        {provide: AccessSessionService, useValue: session},
        {provide: NotificationService, useValue: notifications}
      ]
    });
  });
  afterEach(() => TestBed.resetTestingModule());

  function page() {
    const fixture = TestBed.createComponent(ProcessAssignmentForm);
    fixture.componentRef.setInput('process', process);
    fixture.detectChanges();
    return {fixture, component: fixture.componentInstance};
  }

  it('renders readable indicator and person selectors and sends the exact assignment DTO', () => {
    const {fixture, component} = page();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('#indicator')?.textContent).toContain('Indicador de prueba');
    expect(root.querySelector('sec-person-picker')?.textContent).toContain('Persona autorizada');
    expect(root.querySelector('sec-person-picker details')).toBeNull();
    component.indicatorId = 'ind-1';
    component.identityId = 'person-1';
    component.function = 'REVIEWER';
    component.validFrom = '2026-01-01T08:00';
    component.validTo = '2026-01-02T08:00';
    component.reason = 'Motivo sustentado de la asignación';
    component.save();
    expect(api.assign).toHaveBeenCalledWith(process, {
      indicatorId: 'ind-1', identityId: 'person-1', function: 'REVIEWER',
      validFrom: new Date('2026-01-01T08:00').toISOString(),
      validTo: new Date('2026-01-02T08:00').toISOString(),
      reason: 'Motivo sustentado de la asignación'
    });
    expect(notifications.success).toHaveBeenCalled();
  });

  it('keeps the interval and identity validations local', () => {
    const {component} = page();
    component.indicatorId = 'ind-1';
    component.identityId = 'person-1';
    component.validFrom = '2026-01-02T08:00';
    component.validTo = '2026-01-01T08:00';
    component.reason = 'Motivo sustentado de la asignación';
    component.save();
    expect(api.assign).not.toHaveBeenCalled();
    expect(component.error()).toContain('intervalo de fechas válido');
    component.validFrom = '2026-01-01T08:00';
    component.validTo = '2026-01-02T08:00';
    component.identityId = '';
    component.save();
    expect(api.assign).not.toHaveBeenCalled();
    expect(component.error()).toContain('Complete indicador');
  });
});
