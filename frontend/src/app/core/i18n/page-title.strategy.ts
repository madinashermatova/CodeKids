import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';

const BRAND = 'CodeKids Academy';

/**
 * Browser tab title. Routes with `data.titleKey` get a translated "<page> · CodeKids Academy" that
 * follows the language; other routes (the admin area, still English) keep their static `title`.
 */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);
  private last: RouterStateSnapshot | null = null;

  constructor() {
    super();
    this.transloco.langChanges$.subscribe(() => {
      if (this.last) this.updateTitle(this.last);
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.last = snapshot;
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    const key = route.data['titleKey'];
    if (typeof key === 'string') {
      this.title.setTitle(`${this.transloco.translate(key)} · ${BRAND}`);
      return;
    }
    const built = this.buildTitle(snapshot);
    if (built !== undefined) this.title.setTitle(built);
  }
}
