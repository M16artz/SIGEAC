import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { NAV_MODULES } from '../../core/layout/app-layout.navigation';
import { AccessSessionService } from './data-access/access-session.service';

export const accessGuard: CanActivateFn = (_route, state) => {
  const session = inject(AccessSessionService);
  const router = inject(Router);
  return session.ensure().pipe(
    map(() => true),
    catchError(() => of(router.createUrlTree(['/access/login'], {queryParams: {returnUrl: state.url}})))
  );
};

/**
 * Restricción de navegación por rol. Es una mejora de experiencia: la
 * autorización definitiva de cada operación permanece en el backend. Si la
 * identidad no tiene un rol vigente para el módulo o la opción, se vuelve al
 * inicio de acceso con un aviso legible en lugar de mostrar una pantalla vacía.
 */
export const roleGuard: CanActivateFn = (route) => {
  const session = inject(AccessSessionService);
  const router = inject(Router);
  const explicit = route.data['roles'] as readonly string[] | undefined;
  const moduleId = route.data['moduleAccess'] as string | undefined;
  const required = explicit ?? NAV_MODULES.find((module) => module.id === moduleId)?.roles;
  if (!required) {
    return true;
  }
  const denied = ['/access'];
  const queryParams = {denied: moduleId ?? route.routeConfig?.path ?? 'module'};
  return session.ensure().pipe(
    map((identity) => identity.assignments.some((assignment) => required.includes(assignment.roleCode))
      ? true
      : router.createUrlTree(denied, {queryParams})),
    catchError(() => of(router.createUrlTree(['/access/login'])))
  );
};
