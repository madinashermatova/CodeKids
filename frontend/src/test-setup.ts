import { TestBed } from '@angular/core/testing';
import { provideTestTransloco } from './app/core/i18n/testing';

// Every spec gets the real dictionaries with English active, like the app after start-up.
// A spec that needs another language adds provideTestTransloco('uz') to its own providers.
beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideTestTransloco()] });
});
