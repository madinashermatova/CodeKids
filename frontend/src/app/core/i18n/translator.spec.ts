import { TestBed } from '@angular/core/testing';
import { ApiError } from '../api/api-error';
import { LanguageService } from './language.service';
import { Translator } from './translator';
import { provideTestTransloco } from './testing';

describe('Translator', () => {
  function setup(lang: 'en' | 'uz' | 'ru') {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [...provideTestTransloco(lang)] });
    TestBed.inject(LanguageService).set(lang);
    return TestBed.inject(Translator);
  }

  it('picks plural forms by the language rules', () => {
    const en = setup('en');
    expect(en.plural('quiz.questionCount', 1)).toBe('1 question');
    expect(en.plural('quiz.questionCount', 5)).toBe('5 questions');
    const ru = setup('ru');
    expect([1, 2, 5, 21].map((n) => ru.plural('quiz.questionCount', n))).toEqual(['1 вопрос', '2 вопроса', '5 вопросов', '21 вопрос']);
    const uz = setup('uz');
    expect(uz.plural('quiz.questionCount', 3)).toBe('3 savol');
  });

  it('turns an API error code into the active language, never the server text', () => {
    const ru = setup('ru');
    const err = new ApiError(403, 'LESSON_LOCKED', 'This lesson is locked.');
    expect(ru.error(err)).toBe('Этот урок пока закрыт.');
    expect(ru.error(new ApiError(500, 'WHATEVER', 'English server text'), 'quiz.loadFailed')).toBe('Не удалось загрузить тест.');
    expect(ru.error(new Error('x'))).toBe('Что-то пошло не так. Попробуй ещё раз.');
  });

  it('falls back when a key is missing', () => {
    const en = setup('en');
    expect(en.tryT('achievements.NEW_ONE.title', 'Server title')).toBe('Server title');
  });
});
