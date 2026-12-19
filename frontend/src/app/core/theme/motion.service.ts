import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';

export const MOTION_STORAGE_KEY = 'ck.motion';

/**
 * The "Animations" switch in the profile. On by default; a child (or parent) with a slow phone can turn it off.
 * `data-motion="off"` on `<html>` stops every animation and transition (see styles/_base.scss). The device's own
 * "reduce motion" setting is honoured separately and always wins. Kept on this device only.
 */
@Injectable({ providedIn: 'root' })
export class MotionService {
  private readonly document = inject(DOCUMENT);
  readonly enabled = signal(true);

  init(): void {
    try {
      this.enabled.set(this.document.defaultView?.localStorage.getItem(MOTION_STORAGE_KEY) !== 'off');
    } catch {
      this.enabled.set(true);
    }
    this.apply();
  }

  set(enabled: boolean): void {
    this.enabled.set(enabled);
    try {
      this.document.defaultView?.localStorage.setItem(MOTION_STORAGE_KEY, enabled ? 'on' : 'off');
    } catch {
      /* private mode: lasts until the page closes */
    }
    this.apply();
  }

  private apply(): void {
    const root = this.document.documentElement;
    if (this.enabled()) delete root.dataset['motion'];
    else root.dataset['motion'] = 'off';
  }
}
