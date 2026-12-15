import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, HostListener, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AccessSessionService } from '../../features/access/data-access/access-session.service';
import type { CurrentIdentity } from '../../features/access/data-access/access.models';
import { NAV_MODULES, NavModule } from './app-layout.navigation';
import { displayLabel } from '../../shared/labels/display-labels';
import {ToastContainerComponent} from '../../shared/notifications/toast-container.component';
import {environment} from '../../../environments/environment';

@Component({
  selector: 'sec-app-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, ToastContainerComponent],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppLayoutComponent implements OnDestroy {
  readonly demonstration = environment.demonstration;
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly changeDetector = inject(ChangeDetectorRef);
  readonly session = inject(AccessSessionService);

  private readonly initialUrl = this.document.location?.pathname
    ? `${this.document.location.pathname}${this.document.location.search}`
    : this.router.url;

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    {initialValue: this.initialUrl}
  );

  readonly isLogin = computed(() => this.currentUrl().startsWith('/access/login'));

  readonly modules = computed<readonly NavModule[]>(() => {
    const identity = this.session.identity();
    return NAV_MODULES
      .filter((module) => this.allowed(module.roles, identity))
      .map((module) => ({
        ...module,
        items: module.items.filter((item) => this.allowed(item.roles, identity))
      }));
  });

  readonly activeModule = computed(() => {
    const segment = this.currentUrl().split('?')[0].split('/')[1] ?? '';
    return this.modules().find((module) => module.id === segment) ?? this.modules().at(0) ?? null;
  });

  readonly roleLabel = computed(() => {
    const identity = this.session.identity();
    if (!identity) {
      return '';
    }
    if (identity.assignments.length === 0) {
      return identity.technical ? 'Cuenta técnica' : 'Sin rol asignado';
    }
    const names = [...new Set(identity.assignments.map((assignment) => displayLabel(assignment.roleCode)))];
    return names.length > 1 ? `${names[0]} +${names.length - 1}` : names[0];
  });

  readonly initials = computed(() => {
    const name = this.session.identity()?.displayName?.trim();
    if (!name) {
      return '?';
    }
    const parts = name.split(/\s+/).filter(Boolean);
    const first = parts[0]?.charAt(0) ?? '';
    const last = parts.length > 1 ? parts[parts.length - 1]?.charAt(0) ?? '' : '';
    return `${first}${last}`.toUpperCase();
  });

  readonly mobileOpen = signal(false);
  readonly profileOpen = signal(false);
  private lastFocused: HTMLElement | null = null;
  private previousOverflow = '';

  @ViewChild('profileTrigger') private profileTrigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('menuTrigger') private menuTrigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('mobileNav') private mobileNav?: ElementRef<HTMLElement>;
  @ViewChild('mobileClose') private mobileClose?: ElementRef<HTMLButtonElement>;

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (event.target instanceof Element && !event.target.closest('.app-profile')) {
      this.profileOpen.set(false);
    }
  }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      if (this.mobileOpen()) {
        event.preventDefault();
        this.closeMobile();
        return;
      }
      this.closeProfile();
      return;
    }
    if (event.key === 'Tab' && this.mobileOpen()) {
      this.trapMobileFocus(event);
    }
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.mobileOpen() && this.document.defaultView?.innerWidth && this.document.defaultView.innerWidth >= 1024) {
      this.closeMobile(false);
    }
  }

  ngOnDestroy(): void {
    this.unlockScroll();
  }

  openMobile(): void {
    if (this.mobileOpen()) {
      return;
    }
    this.lastFocused = this.document.activeElement instanceof HTMLElement ? this.document.activeElement : null;
    this.mobileOpen.set(true);
    this.lockScroll();
    this.changeDetector.detectChanges();
    this.mobileClose?.nativeElement.focus();
  }

  closeMobile(restoreFocus = true): void {
    if (!this.mobileOpen()) {
      return;
    }
    this.mobileOpen.set(false);
    this.unlockScroll();
    this.changeDetector.detectChanges();
    if (restoreFocus) {
      const target = this.lastFocused?.isConnected ? this.lastFocused : this.menuTrigger?.nativeElement;
      target?.focus();
    }
    this.lastFocused = null;
  }

  private closeProfile(): void {
    if (this.profileOpen()) {
      this.profileOpen.set(false);
      this.profileTrigger?.nativeElement.focus();
    }
  }

  private trapMobileFocus(event: KeyboardEvent): void {
    const container = this.mobileNav?.nativeElement;
    if (!container) {
      return;
    }
    const focusable = Array.from(container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter((element) => !element.closest('[hidden]') && element.getAttribute('aria-hidden') !== 'true');
    if (focusable.length === 0) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = this.document.activeElement;
    if (!(active instanceof HTMLElement) || !container.contains(active)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private lockScroll(): void {
    this.previousOverflow = this.document.documentElement.style.overflow;
    this.document.documentElement.style.overflow = 'hidden';
  }

  private unlockScroll(): void {
    this.document.documentElement.style.overflow = this.previousOverflow;
  }

  onProfileFocusOut(event: FocusEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) {
      this.profileOpen.set(false);
    }
  }

  openModule(module: NavModule): void {
    this.closeMobile(false);
    this.profileOpen.set(false);
    const target = module.items[0]?.path;
    if (target) {
      void this.router.navigateByUrl(target);
    }
  }

  logout(): void {
    this.profileOpen.set(false);
    this.session.logout().subscribe({
      next: () => void this.router.navigate(['/access/login']),
      error: () => {
        this.session.clear();
        void this.router.navigate(['/access/login']);
      }
    });
  }

  private allowed(roles: readonly string[] | undefined, identity: CurrentIdentity | null): boolean {
    return !roles || (identity?.assignments.some((assignment) => roles.includes(assignment.roleCode)) ?? false);
  }
}
