import {TestBed} from '@angular/core/testing';
import {of,throwError,Subject} from 'rxjs';
import {HttpErrorResponse} from '@angular/common/http';
import {ApiProblemError} from '../../../core/http/api-client';
import {NotificationService} from '../../../shared/notifications/notification.service';
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {CareerApi,Career,AcademicUnit} from '../data-access/career-api.service';
import {CareerCatalogPage} from './career-catalog.page';
describe('Career catalog',()=>{
  const unit: AcademicUnit={id:'unit-1',revision:1,createdBy:'actor',createdAt:'2026-01-01T00:00:00Z',status:'ACTIVE',data:{code:'U',name:'Unidad sintética'}};
  const career: Career={id:'career-1',revision:3,createdBy:'actor',createdAt:'2026-01-01T00:00:00Z',status:'ACTIVE',classificationPending:false,data:{code:'C',name:'Carrera sintética',academicUnitId:unit.id,validFrom:'2020-01-01',validUntil:null}};
  const api={access:vi.fn(),careers:vi.fn(),units:vi.fn(),getUnit:vi.fn(),history:vi.fn(),saveCareer:vi.fn(),saveUnit:vi.fn(),careerState:vi.fn(),unitState:vi.fn()};
  beforeEach(()=>{vi.resetAllMocks();api.access.mockReturnValue(of({canManage:true}));api.careers.mockReturnValue(of({items:[career],page:0,size:20,totalElements:1}));api.units.mockReturnValue(of({items:[unit],page:0,size:100,totalElements:1}));api.saveCareer.mockReturnValue(of(career));TestBed.configureTestingModule({imports:[CareerCatalogPage],providers:[{provide:CareerApi,useValue:api}]});});
  it('requires the complete career form and validates dates before mutation',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    page.saveCareer();expect(api.saveCareer).not.toHaveBeenCalled();
    page.careerForm.setValue({...career.data,validUntil:'2019-01-01'});page.saveCareer();expect(api.saveCareer).not.toHaveBeenCalled();expect(page.error()).toContain('fecha final');
  });
  it('preserves the current record revision when editing',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    page.editCareer(career);page.careerForm.controls.name.setValue('Nombre actualizado');page.saveCareer();
    expect(api.saveCareer).toHaveBeenCalledWith({...career.data,name:'Nombre actualizado'},career);expect(page.editingCareer()).toBeNull();
    expect(TestBed.inject(NotificationService).notifications()).toEqual([expect.objectContaining({kind:'success',title:'Catálogo actualizado'})]);
  });
  it('associates career and unit errors and scopes submission focus to the relevant form',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();
    const root=fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[aria-invalid="true"]')).toBeNull();
    const careerForm=root.querySelector<HTMLFormElement>('#career-form')!;
    expect(careerForm.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
    careerForm.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    expect(document.activeElement).toBe(root.querySelector('#career-code'));
    const unitForm=root.querySelector<HTMLFormElement>('#unit-form')!;
    unitForm.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    expect(document.activeElement).toBe(root.querySelector('#unit-code'));
    for(const [field,error] of [['career-code','career-code-error'],['career-name','career-name-error'],
      ['career-unit','career-unit-error'],['career-from','career-from-error'],['unit-code','unit-code-error'],['unit-name','unit-name-error']]){
      const control=root.querySelector(`#${field}`)!;
      expect(control.getAttribute('aria-invalid')).toBe('true');
      expect(control.getAttribute('aria-describedby')?.split(/\s+/)).toContain(error);
      expect(root.querySelectorAll(`#${error}`)).toHaveLength(1);
      expect(root.querySelector(`#${error}`)?.textContent?.trim()).toBeTruthy();
    }
    fixture.componentInstance.careerForm.setValue({...career.data,validUntil:''});
    fixture.componentInstance.unitForm.setValue(unit.data);
    fixture.detectChanges();
    expect(root.querySelector('[aria-invalid="true"]')).toBeNull();
    expect(root.querySelector('.sigeac-field-error')).toBeNull();
    expect(root.querySelector('#career-unit')?.getAttribute('aria-describedby')).toBe('career-unit-help');
    expect(api.saveCareer).not.toHaveBeenCalled();expect(api.saveUnit).not.toHaveBeenCalled();
  });
  it('focuses and describes an invalid period and removes the reference after correction',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    const root=fixture.nativeElement as HTMLElement;
    page.careerForm.setValue({...career.data,validUntil:'2019-01-01'});page.saveCareer();
    expect(document.activeElement).toBe(root.querySelector('#career-until'));
    expect(root.querySelector('#career-until')?.getAttribute('aria-describedby')).toBe('career-until-help catalog-error');
    expect(root.querySelector('#catalog-error')?.textContent).toContain('fecha final');
    page.careerForm.controls.validUntil.setValue('2030-01-01');fixture.detectChanges();
    expect(root.querySelector('#career-until')?.getAttribute('aria-invalid')).toBe('false');
    expect(root.querySelector('#career-until')?.getAttribute('aria-describedby')).toBe('career-until-help');
    expect(root.querySelector('#catalog-error')).toBeNull();
  });
  it('associates the existing short-reason error without dropping its help',async()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();
    const root=fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    const reason=root.querySelector<HTMLTextAreaElement>('#state-reason')!;
    reason.value='corto';reason.dispatchEvent(new Event('input'));fixture.detectChanges();
    expect(root.querySelector('#state-reason')?.getAttribute('aria-invalid')).toBe('true');
    expect(root.querySelector('#state-reason')?.getAttribute('aria-describedby')).toBe('state-reason-help state-reason-error');
    expect(root.querySelector('#state-reason-error')?.textContent).toContain('al menos 10');
    reason.value='Motivo de cambio documentado';reason.dispatchEvent(new Event('input'));fixture.detectChanges();
    expect(root.querySelector('#state-reason')?.getAttribute('aria-describedby')).toBe('state-reason-help');
    expect(root.querySelector('#state-reason-error')).toBeNull();
  });
  it('hides mutation forms for a read-only actor',()=>{
    api.access.mockReturnValue(of({canManage:false}));const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#career-code')).toBeNull();expect(fixture.nativeElement.textContent).toContain('Carrera sintética');
  });
  it('requires a state-decision reason and retains failed edits',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    page.changeCareerState(career);expect(api.careerState).not.toHaveBeenCalled();
    page.editCareer(career);api.saveCareer.mockReturnValue(throwError(()=>new Error('stale')));page.saveCareer();
    expect(page.editingCareer()).toEqual(career);expect(page.busy()).toBe(false);
    expect(TestBed.inject(NotificationService).notifications()).toEqual([expect.objectContaining({kind:'error'})]);
  });
  it('uses explicit semantic action variants without changing state restrictions',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();
    const root=fixture.nativeElement as HTMLElement;
    expect(root.querySelector('[aria-label="Editar carrera C"]')?.classList.contains('sigeac-btn--warning-soft')).toBe(true);
    expect(root.querySelector('[aria-label="Consultar historial de C"]')?.classList.contains('sigeac-btn--success-soft')).toBe(true);
    const deactivate=root.querySelector<HTMLButtonElement>('[aria-label="Desactivar carrera C"]')!;
    expect(deactivate.classList.contains('sigeac-btn--danger-soft')).toBe(true);
    expect(deactivate.disabled).toBe(true);
    fixture.componentInstance.careers.update(value=>({...value!,items:[{...career,status:'DISABLED'}]}));fixture.detectChanges();
    expect(root.querySelector('[aria-label="Reactivar carrera C"]')?.classList.contains('sigeac-btn--success-soft')).toBe(true);
    expect(root.querySelector('[aria-label="Editar unidad U"]')?.classList.contains('sigeac-btn--warning-soft')).toBe(true);
  });
  it('shows loading, prevents duplicate queries and renders an empty response',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    const response=new Subject<{items:Career[];page:number;size:number;totalElements:number}>();
    api.careers.mockReturnValue(response);page.careerQuery='sin coincidencias';page.loadCareers(0);page.loadCareers(0);fixture.detectChanges();
    expect(api.careers).toHaveBeenCalledTimes(2);expect(api.careers).toHaveBeenLastCalledWith(0,'sin coincidencias');
    expect(fixture.nativeElement.textContent).toContain('Cargando carreras');
    response.next({items:[],page:0,size:20,totalElements:0});response.complete();fixture.detectChanges();
    expect(page.loadingCareers()).toBe(false);expect(fixture.nativeElement.textContent).toContain('No hay carreras visibles');
  });
  it('clears stale results after failure and clears the error on retry',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    api.careers.mockReturnValue(throwError(()=>new HttpErrorResponse({status:0})));
    page.loadCareers(0);fixture.detectChanges();
    expect(page.careers()).toBeNull();expect(page.loadingCareers()).toBe(false);expect(page.error()).toContain('conectar con la API');
    api.careers.mockReturnValue(of({items:[career],page:0,size:20,totalElements:1}));page.loadCareers(0);
    expect(page.error()).toBe('');expect(page.careers()?.items).toEqual([career]);
  });
  it.each([401,403])('explains authorization failure %s',status=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    api.careers.mockReturnValue(throwError(()=>new ApiProblemError({status,type:'about:blank',title:'Error',detail:'Acceso denegado',instance:'/careers',code:'ACCESS_DENIED',correlationId:'test-correlation',details:{}})));
    page.loadCareers(0);
    expect(page.error()).toContain(status===401 ? 'Inicie sesión' : 'autorización');
    if(status===401)expect(page.canManage()).toBe(false);
  });
  it('keeps failed edits and reports session expiration through notifications',()=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    page.editCareer(career);api.saveCareer.mockReturnValue(throwError(()=>new HttpErrorResponse({status:401})));page.saveCareer();
    expect(page.editingCareer()).toEqual(career);expect(page.busy()).toBe(false);expect(page.canManage()).toBe(false);
    expect(page.error()).toContain('Inicie sesión');
    expect(TestBed.inject(NotificationService).notifications()).toEqual([expect.objectContaining({kind:'error',description:page.error()})]);
  });
  it.each([412,500])('does not expose backend diagnostics for status %s',status=>{
    const fixture=TestBed.createComponent(CareerCatalogPage);fixture.detectChanges();const page=fixture.componentInstance;
    api.careers.mockReturnValue(throwError(()=>new ApiProblemError({status,type:'about:blank',title:'Error',detail:'private-backend-diagnostics',instance:'/careers',code:'UNKNOWN_ERROR',correlationId:'private-correlation',details:{}})));
    page.loadCareers(0);
    expect(page.error()).not.toContain('private-backend-diagnostics');expect(page.error()).not.toContain('private-correlation');
    expect(page.error()).toContain(status===412 ? 'Recargue' : 'No fue posible');
  });
});
