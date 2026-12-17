import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { AccessSessionService } from '../../features/access/data-access/access-session.service';
import { CurrentIdentity } from '../../features/access/data-access/access.models';
import { AppLayoutComponent } from './app-layout.component';
import {NotificationService} from '../../shared/notifications/notification.service';

@Component({ standalone: true, template: '' })
class EmptyPage {}

const displayName = 'María Fernanda Apellidos Completos de la Universidad';

async function setup(logoutFails = false) {
  const identity = signal<CurrentIdentity | null>({
    id: 'user', displayName, technical: false,
    assignments: [{id: 'assignment', roleCode: 'FUNCTIONAL_ADMIN', roleName: '', careerId: 'career',
      processId: null, indicatorId: null, validFrom: '2026-01-01', validTo: '2030-01-01'}]
  });
  const session = { identity, clear: vi.fn(), logout: vi.fn().mockReturnValue(
    logoutFails ? throwError(() => new Error('Network error')) : of(undefined)
  ) };
  TestBed.configureTestingModule({imports: [AppLayoutComponent], providers: [
    provideRouter([
      {path: 'access/users', component: EmptyPage},
      {path: 'careers', component: EmptyPage},
      {path: 'access', component: EmptyPage},
      {path: 'access/login', component: EmptyPage}
    ]),
    {provide: AccessSessionService, useValue: session}
  ]});
  const router = TestBed.inject(Router);
  await router.navigateByUrl('/access');
  const fixture = TestBed.createComponent(AppLayoutComponent);
  fixture.detectChanges();
  return {fixture, router, session};
}

describe('AppLayoutComponent profile', () => {
  it('renders one profile above the views, outside the sidebar, with real identity data', async () => {
    const {fixture} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.app-profile')).toHaveLength(1);
    expect(root.querySelector('aside .app-profile')).toBeNull();
    expect(root.querySelector('.app-heading .profile-name')?.textContent).toContain(displayName);
    expect(root.querySelector('.profile-role')?.textContent).toContain('Administrador funcional');
    expect(root.querySelector('.profile-avatar')?.textContent?.trim()).toBe('MU');
  });

  it('toggles options and closes with Escape, outside clicks, or focus leaving the profile', async () => {
    const {fixture} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('.profile-trigger') as HTMLButtonElement;
    trigger.click(); fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(root.querySelector('#profile-options')?.textContent).toContain(displayName);
    expect(root.querySelector('#profile-options a')?.textContent).toContain('Mi acceso');
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    trigger.click(); fixture.detectChanges();
    root.querySelector('.app-breadcrumb')?.dispatchEvent(new MouseEvent('click', {bubbles: true}));
    fixture.detectChanges();
    expect(root.querySelector('#profile-options')).toBeNull();
    trigger.click(); fixture.detectChanges();
    root.querySelector('.app-profile')?.dispatchEvent(new FocusEvent('focusout', {relatedTarget: root}));
    fixture.detectChanges();
    expect(root.querySelector('#profile-options')).toBeNull();
  });

  for (const fails of [false, true]) {
    it(`keeps logout and login navigation working (${fails ? 'error' : 'success'})`, async () => {
      const {fixture, router, session} = await setup(fails);
      const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      const root = fixture.nativeElement as HTMLElement;
      (root.querySelector('.profile-trigger') as HTMLButtonElement).click(); fixture.detectChanges();
      (root.querySelector('#profile-options button') as HTMLButtonElement).click(); fixture.detectChanges();
      expect(session.logout).toHaveBeenCalledTimes(1);
      expect(navigate).toHaveBeenCalledWith(['/access/login']);
      expect(session.clear).toHaveBeenCalledTimes(fails ? 1 : 0);
      expect(root.querySelector('#profile-options')).toBeNull();
    });
  }

  it('opens the mobile navigation, traps focus, closes with Escape and restores focus', async () => {
    const {fixture} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    const sidebar = root.querySelector('#app-sidebar') as HTMLElement;
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-label')).toBe('Abrir navegación de módulos');
    expect(sidebar.classList.contains('app-sidebar--open')).toBe(false);
    expect(Array.from(root.querySelectorAll<HTMLButtonElement>('button[aria-label="Cerrar navegación"]'))
      .some((button) => !button.closest('#app-sidebar'))).toBe(false);
    trigger.focus();
    trigger.click(); fixture.detectChanges();

    const main = root.querySelector('#main-content') as HTMLElement;
    const close = root.querySelector('#app-sidebar [aria-label="Cerrar navegación"]') as HTMLButtonElement;
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-label')).toBe('Cerrar navegación de módulos');
    expect(sidebar.classList.contains('app-sidebar--open')).toBe(true);
    expect(main.hasAttribute('inert')).toBe(true);
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.activeElement).toBe(close);

    const focusable = Array.from(sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    last.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true}));
    expect(document.activeElement).toBe(first);
    first.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', shiftKey: true, bubbles: true, cancelable: true}));
    expect(document.activeElement).toBe(last);

    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-label')).toBe('Abrir navegación de módulos');
    expect(sidebar.classList.contains('app-sidebar--open')).toBe(false);
    expect(main.hasAttribute('inert')).toBe(false);
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.activeElement).toBe(trigger);
  });

  it('closes the mobile navigation from the close button and the backdrop, restoring trigger focus', async () => {
    const {fixture} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    (root.querySelector('#app-sidebar [aria-label="Cerrar navegación"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);

    trigger.click(); fixture.detectChanges();
    const backdrop = Array.from(root.querySelectorAll<HTMLButtonElement>('button[aria-label="Cerrar navegación"]'))
      .find((button) => !button.closest('#app-sidebar'));
    expect(backdrop).toBeTruthy();
    backdrop?.click(); fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('closes the mobile navigation on submenu activation and focuses main content', async () => {
    const {fixture, router} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    const main = root.querySelector('#main-content') as HTMLElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    const link = root.querySelector('#app-sidebar a[href="/access/users"]') as HTMLAnchorElement;
    link.focus(); link.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/access/users');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(main.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(main);
  });

  it('closes the mobile navigation when the current submenu link is activated again', async () => {
    const {fixture, router} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    const main = root.querySelector('#main-content') as HTMLElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    const link = root.querySelector('#app-sidebar a[href="/access"]') as HTMLAnchorElement;
    link.focus(); link.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/access');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(main);
  });

  it('closes the mobile navigation on module activation and focuses main content', async () => {
    const {fixture, router} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    const main = root.querySelector('#main-content') as HTMLElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    const moduleButton = root.querySelector('#app-sidebar .module-rail button[aria-label="Carreras"]') as HTMLButtonElement;
    moduleButton.focus(); moduleButton.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(router.url).toBe('/careers');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(main);
  });

  it('closes the mobile navigation when navigation completes programmatically and focuses main content', async () => {
    const {fixture, router} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    const main = root.querySelector('#main-content') as HTMLElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    await router.navigateByUrl('/access/users');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(main.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(main);
  });

  it('closes on completed navigation without stealing focus already placed outside the sidebar', async () => {
    const {fixture, router} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    const destination = document.createElement('button');
    document.body.appendChild(destination);
    try {
      destination.focus();
      await router.navigateByUrl('/access/users');
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(destination);
    } finally {
      destination.remove();
    }
  });

  it('ignores Escape already handled by a higher-priority dialog while the mobile navigation is open', async () => {
    const {fixture} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    trigger.focus(); trigger.click(); fixture.detectChanges();
    const close = root.querySelector('#app-sidebar [aria-label="Cerrar navegación"]') as HTMLButtonElement;
    const handled = new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true});
    handled.preventDefault();
    document.dispatchEvent(handled);
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(close);
    document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true, cancelable: true}));
    fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('moves focus from the desktop sidebar to the trigger when resizing to mobile closed', async () => {
    const {fixture} = await setup();
    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector('[aria-controls="app-sidebar"]') as HTMLButtonElement;
    const link = root.querySelector('#app-sidebar a[href="/access/users"]') as HTMLAnchorElement;
    const previousWidth = window.innerWidth;
    try {
      Object.defineProperty(window, 'innerWidth', {configurable: true, value: 1440});
      link.focus();
      expect(document.activeElement).toBe(link);
      Object.defineProperty(window, 'innerWidth', {configurable: true, value: 390});
      window.dispatchEvent(new Event('resize'));
      fixture.detectChanges();
      expect(document.activeElement).toBe(trigger);
    } finally {
      Object.defineProperty(window, 'innerWidth', {configurable: true, value: previousWidth});
    }
  });

  it('does not render the profile on the login page', async () => {
    const {fixture, router} = await setup();
    await router.navigateByUrl('/access/login'); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.app-heading')).toBeNull();
    expect(fixture.nativeElement.querySelector('sec-toast-container')).toBeNull();
  });
  it('keeps notifications across authenticated navigation and clears them on login', async () => {
    const {fixture, router} = await setup(); const service = TestBed.inject(NotificationService);
    service.error('No se pudo guardar', 'Revise los datos.'); fixture.detectChanges();
    await router.navigateByUrl('/access?section=users'); fixture.detectChanges();
    expect(service.notifications()).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.toast-error')).not.toBeNull();
    await router.navigateByUrl('/access/login'); fixture.detectChanges();
    expect(service.notifications()).toHaveLength(0);
    expect(fixture.nativeElement.querySelector('sec-toast-container')).toBeNull();
  });
});
