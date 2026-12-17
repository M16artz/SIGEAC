import {ChangeDetectorRef} from '@angular/core';

/**
 * Renders pending validation messages before focusing the first field marked
 * invalid inside the submitted form. Scopes the search so sibling forms keep
 * their own focus state.
 */
export function focusFirstInvalidField(
  host: HTMLElement,
  changeDetector: ChangeDetectorRef,
  selector: string
): void {
  changeDetector.detectChanges();
  const container = host.matches(selector) ? host : host.querySelector<HTMLElement>(selector);
  container?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}
