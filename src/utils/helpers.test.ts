import { describe, expect, it, vi } from 'vitest';
import { formatDuration, getLocale } from '@openmrs/esm-framework';
import { type TFunction } from 'i18next';
import { type AssignedEnrollment, type CourseModule } from '../types';
import {
  formatFileSize,
  formatList,
  formatNumber,
  getTextLanguage,
  toSearchText,
  formatMinutes,
  formatPercentage,
  getErrorMessage,
  countsTowardScore,
  getEnrollmentStatus,
  hasPartialEstimate,
  getLocalizedText,
  getResumeModule,
  getUploadErrorMessage,
  isValidUUID,
  shuffle,
} from './helpers';

describe('getLocalizedText', () => {
  it('returns the text in the current language', () => {
    expect(getLocalizedText('fr', { en: 'Form', fr: 'Formulaire' })).toBe('Formulaire');
  });

  it('uses the base language of a regional locale', () => {
    expect(getLocalizedText('fr-CA', { en: 'Form', fr: 'Formulaire' })).toBe('Formulaire');
  });

  it('falls back to English, then to any available language', () => {
    expect(getLocalizedText('es', { en: 'Form', fr: 'Formulaire' })).toBe('Form');
    expect(getLocalizedText('es', { fr: 'Formulaire' })).toBe('Formulaire');
  });

  it('returns an empty string when there is no text', () => {
    expect(getLocalizedText('en', undefined)).toBe('');
    expect(getLocalizedText('en', {})).toBe('');
  });
});

describe('formatMinutes', () => {
  it('formats minutes, whole hours, hours with minutes and fractions of a minute', () => {
    vi.mocked(formatDuration).mockReturnValue('formatted');

    expect(formatMinutes(45)).toBe('formatted');
    expect(formatDuration).toHaveBeenLastCalledWith({ minutes: 45 }, { style: 'short' });
    formatMinutes(120);
    expect(formatDuration).toHaveBeenLastCalledWith({ hours: 2 }, { style: 'short' });
    formatMinutes(95);
    expect(formatDuration).toHaveBeenLastCalledWith({ hours: 1, minutes: 35 }, { style: 'short' });
    formatMinutes(2.5);
    expect(formatDuration).toHaveBeenLastCalledWith({ minutes: 2, seconds: 30 }, { style: 'short' });
  });

  it('gives a time under a minute in seconds alone', () => {
    formatMinutes(0.1);
    expect(formatDuration).toHaveBeenLastCalledWith({ seconds: 6 }, { style: 'short' });
    formatMinutes(0.001);
    expect(formatDuration).toHaveBeenLastCalledWith({ seconds: 0 }, { style: 'short', secondsDisplay: 'always' });
  });
});

describe('isValidUUID', () => {
  it('accepts UUIDs and rejects other text', () => {
    expect(isValidUUID('3f2504e0-4f89-11d3-9a0c-0305e82c3301')).toBe(true);
    expect(isValidUUID('courses')).toBe(false);
  });
});

const t = ((_key: string, defaultValue: string) => defaultValue) as unknown as TFunction;

describe('getErrorMessage', () => {
  it('gives the reasons of a validation error instead of its summary', () => {
    const error = {
      responseBody: {
        error: {
          message: 'Invalid Submission',
          globalErrors: [{ message: 'Username is in use.' }],
          fieldErrors: { password: [{ message: 'Password is too short.' }] },
        },
      },
    };

    expect(getErrorMessage(t, error)).toBe('Username is in use. Password is too short.');
  });

  it('drops the brackets the server puts around some messages', () => {
    const error = { responseBody: { error: { message: '[Username admin or system id 10-9 is already in use.]' } } };

    expect(getErrorMessage(t, error)).toBe('Username admin or system id 10-9 is already in use.');
  });

  it('says the error is unknown when it is not a REST error', () => {
    expect(getErrorMessage(t, new Error('network'))).toBe('An unknown error occurred');
  });
});

describe('getUploadErrorMessage', () => {
  it('says the file is too large when a proxy refuses it', () => {
    const error = { response: { status: 413 }, responseBody: '<html>413 Request Entity Too Large</html>' };

    expect(getUploadErrorMessage(t, error)).toBe(
      'The file is larger than the server accepts. An administrator can raise the upload limit.',
    );
  });

  it('gives the message of any other error', () => {
    const error = { response: { status: 400 }, responseBody: { error: { message: 'Invalid file type: text/html' } } };

    expect(getUploadErrorMessage(t, error)).toBe('Invalid file type: text/html');
  });
});

describe('shuffle', () => {
  it('returns the same items in another order', () => {
    const items = ['a', 'b', 'c'];

    for (let run = 0; run < 50; run++) {
      const shuffled = shuffle(items);
      expect(shuffled).not.toEqual(items);
      expect([...shuffled].sort()).toEqual(items);
    }
  });

  it('gives the same order every time for the same seed', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const seeded = shuffle(items, 'matching exercise');

    expect(seeded).not.toEqual(items);
    expect(shuffle(items, 'matching exercise')).toEqual(seeded);
  });

  it('keeps two items apart from their given order', () => {
    expect(shuffle(['a', 'b'])).toEqual(['b', 'a']);
  });

  it('returns a single item as it is', () => {
    expect(shuffle(['a'])).toEqual(['a']);
  });
});

describe('getResumeModule', () => {
  const modules = [
    { uuid: 'm0', moduleType: 'EXERCISE', required: true },
    { uuid: 'm1', moduleType: 'EXERCISE', required: true },
    { uuid: 'm2', moduleType: 'EXERCISE', required: true },
  ] as Array<CourseModule>;

  it('resumes at the module opened last', () => {
    const completed = new Set(['m0', 'm1']);
    expect(getResumeModule(modules, { lastAccessedModule: { uuid: 'm2' } }, completed, completed)).toBe(modules[2]);
  });

  it('resumes at the first incomplete module when the one opened last left the course', () => {
    const completed = new Set(['m0']);
    expect(getResumeModule(modules, { lastAccessedModule: { uuid: 'gone' } }, completed, completed)).toBe(modules[1]);
  });

  it('starts a review of a completed course at the first module', () => {
    const completed = new Set(['m0', 'm1', 'm2']);
    const enrollment = { lastAccessedModule: { uuid: 'm2' }, dateCompleted: '2026-12-18T10:00:00.000+0000' };
    expect(getResumeModule(modules, enrollment, completed, completed)).toBe(modules[0]);
  });

  it('resumes after a completed module the student opened again, past the optional modules they skipped', () => {
    const withOptional = [
      { uuid: 'm0', moduleType: 'EXERCISE', required: false },
      ...modules.slice(1),
      { uuid: 'm3', moduleType: 'EXERCISE', required: true },
    ] as Array<CourseModule>;
    const completed = new Set(['m1', 'm2']);
    expect(getResumeModule(withOptional, { lastAccessedModule: { uuid: 'm1' } }, completed, completed)).toBe(
      withOptional[3],
    );
  });

  it('resumes past a re-read module at the one the student was working on, not at an optional one they skipped', () => {
    const withOptional = [
      modules[0],
      { uuid: 'o1', moduleType: 'EXERCISE', required: false },
      modules[2],
    ] as Array<CourseModule>;
    const completed = new Set(['m0']);
    expect(
      getResumeModule(withOptional, { lastAccessedModule: { uuid: 'm0' } }, completed, new Set(['m0', 'm2'])),
    ).toBe(withOptional[2]);
  });

  it('does not resume past a re-read module at a module that is still locked', () => {
    // The started lesson before the re-read exercise completes only when the student leaves it.
    const lessonFirst = [
      { uuid: 'l0', moduleType: 'LESSON', required: true },
      ...modules.slice(1),
    ] as Array<CourseModule>;
    const completed = new Set(['m1']);
    expect(getResumeModule(lessonFirst, { lastAccessedModule: { uuid: 'm1' } }, completed, new Set(['l0', 'm1']))).toBe(
      lessonFirst[0],
    );
  });

  it('resumes at the first incomplete module when a new required module locked the one opened last', () => {
    // m1 was added after the student completed m0 and opened m2.
    const completed = new Set(['m0', 'm2']);
    expect(getResumeModule(modules, { lastAccessedModule: { uuid: 'm2' } }, completed, completed)).toBe(modules[1]);
  });
});

describe('formatFileSize', () => {
  it('uses the largest unit the size has at least one of', () => {
    expect(formatFileSize(999)).toBe('999 bytes');
    expect(formatFileSize(1)).toBe('1 byte');
    expect(formatFileSize(2_400_000)).toBe('2.4 MB');
  });

  it('moves to the next unit when the rounded size reaches 1,000', () => {
    expect(formatFileSize(999_949)).toBe('999.9 kB');
    expect(formatFileSize(999_950)).toBe('1 MB');
    expect(formatFileSize(999_999)).toBe('1 MB');
  });
});

describe('formatPercentage', () => {
  it("rounds to one decimal and writes the number as the user's language does", () => {
    expect(formatPercentage(66.666)).toBe('66.7%');
    vi.mocked(getLocale).mockReturnValueOnce('fr');
    expect(formatPercentage(99.5)).toBe('99,5\u00a0%');
  });
});

describe('formatNumber and formatList', () => {
  it("write numbers and lists as the user's language does", () => {
    vi.mocked(getLocale).mockReturnValue('fr');
    expect(formatNumber(2.5, { minimumFractionDigits: 1 })).toBe('2,5');
    expect(formatList(['A', 'B', 'C'])).toBe('A, B et C');
    vi.mocked(getLocale).mockReturnValue('zh');
    expect(formatList(['A', 'B', 'C'])).toBe('A、B和C');
    vi.mocked(getLocale).mockReturnValue('en');
  });
});

describe('toSearchText', () => {
  it('ignores case and accents, and leaves scripts without them as they are', () => {
    expect(toSearchText(' Évaluation ')).toBe('evaluation');
    expect(toSearchText('Đăng ký')).toContain('ang ky');
    expect(toSearchText('ការចុះឈ្មោះ')).toBe('ការចុះឈ្មោះ'.normalize('NFD').replace(/\p{Mn}/gu, ''));
  });
});

describe('getTextLanguage', () => {
  it('names the language the text is shown in, falling back as getLocalizedText does', () => {
    const text = { en: 'Wash your hands', 'pt-BR': 'Lave as mãos' };
    expect(getTextLanguage('pt-BR', text)).toBe('pt-BR');
    expect(getTextLanguage('ar', text)).toBe('en');
    expect(getLocalizedText('ar', text)).toBe('Wash your hands');
    expect(getTextLanguage('fr', { es: 'Lávese las manos' })).toBe('es');
    expect(getTextLanguage('fr', undefined)).toBeUndefined();
  });
});

describe('countsTowardScore', () => {
  const module = (required: boolean, moduleType: 'LESSON' | 'EXERCISE' = 'EXERCISE') =>
    ({ uuid: 'm', display: 'Module', moduleType, required }) as CourseModule;

  it('counts the required exercises, or every exercise in a course without required modules', () => {
    expect(countsTowardScore([module(true), module(false)], module(true))).toBe(true);
    expect(countsTowardScore([module(true), module(false)], module(false))).toBe(false);
    expect(countsTowardScore([module(false)], module(false))).toBe(true);
    expect(countsTowardScore([module(true)], module(true, 'LESSON'))).toBe(false);
  });
});

describe('hasPartialEstimate', () => {
  it('tells whether a module has no estimate', () => {
    expect(hasPartialEstimate([{ lesson: { estimatedMinutes: 5 } }, { exercise: { estimatedMinutes: 2 } }])).toBe(
      false,
    );
    expect(hasPartialEstimate([{ lesson: { estimatedMinutes: 5 } }, { exercise: {} }])).toBe(true);
    expect(hasPartialEstimate([{ lesson: { estimatedMinutes: 0 } }])).toBe(false);
  });
});

describe('getEnrollmentStatus', () => {
  it('tells a course completed below the pass mark from one passed', () => {
    const completed = { dateCompleted: '2026-12-01T10:00:00.000+0000' } as AssignedEnrollment;

    expect(getEnrollmentStatus({ ...completed, passed: false })).toBe('NOT_PASSED');
    expect(getEnrollmentStatus({ ...completed, passed: true })).toBe('COMPLETED');
    expect(getEnrollmentStatus({ ...completed, passed: null })).toBe('COMPLETED');
  });
});
