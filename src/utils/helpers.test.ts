import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatDuration, getLocale } from '@openmrs/esm-framework';
import { type TFunction } from 'i18next';
import { type AssignedEnrollment, type CourseModule } from '../types';
import {
  getCourseActionLabel,
  getMediaUrl,
  toDateString,
  canOpenModule,
  countsTowardScore,
  formatFileSize,
  formatList,
  formatMinutes,
  formatNumber,
  formatPercentage,
  getEnrollmentStatus,
  getErrorMessage,
  getLocalizedText,
  getResumeModule,
  getTextLanguage,
  getUploadErrorMessage,
  hasPartialEstimate,
  isExternalUrl,
  isOptional,
  isValidUUID,
  isWebAddress,
  toSearchText,
  settleWithLimit,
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

  it('says the server could not be reached when a request got no answer', () => {
    expect(getErrorMessage(t, new TypeError('Failed to fetch'))).toBe(
      'The server could not be reached. Check your connection and try again.',
    );
    expect(getErrorMessage(t, new TypeError("Cannot read properties of undefined (reading 'uuid')"))).toBe(
      'An unknown error occurred',
    );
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

describe('getCourseActionLabel', () => {
  it('offers to continue a course once a module has been opened, as its status says it is in progress', () => {
    expect(getCourseActionLabel(t, { progressPercentage: 0, dateCompleted: null })).toBe('Start course');
    expect(
      getCourseActionLabel(t, { progressPercentage: 0, dateCompleted: null, lastAccessedModule: { uuid: 'm1' } }),
    ).toBe('Continue course');
  });
});

describe('canOpenModule', () => {
  it('opens a module after optional ones once the required lesson the student started before them', () => {
    const modules = [
      { uuid: 'lesson', moduleType: 'LESSON', required: true },
      { uuid: 'optional', moduleType: 'LESSON', required: false },
      { uuid: 'exercise', moduleType: 'EXERCISE', required: true },
      { uuid: 'last', moduleType: 'LESSON', required: true },
    ] as Array<CourseModule>;

    expect(canOpenModule(modules, 2, new Set(), new Set(['lesson']))).toBe(true);
    expect(canOpenModule(modules, 2, new Set(), new Set())).toBe(false);
    // An exercise the student started is done only once answered.
    expect(canOpenModule(modules, 3, new Set(['lesson']), new Set(['exercise']))).toBe(false);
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
    // The exercise before the re-read one is open until the student answers it.
    const completed = new Set(['m1']);
    expect(getResumeModule(modules, { lastAccessedModule: { uuid: 'm1' } }, completed, new Set(['m0', 'm1']))).toBe(
      modules[0],
    );
  });

  it('resumes past a re-read module after a lesson the student started, as opening a later module completes it', () => {
    const lessonFirst = [
      { uuid: 'l0', moduleType: 'LESSON', required: true },
      ...modules.slice(1),
    ] as Array<CourseModule>;
    const completed = new Set(['m1']);
    expect(getResumeModule(lessonFirst, { lastAccessedModule: { uuid: 'm1' } }, completed, new Set(['l0', 'm1']))).toBe(
      lessonFirst[2],
    );
  });

  it('passes over an optional exercise the student opened without answering', () => {
    const withOptional = [
      modules[0],
      { uuid: 'o1', moduleType: 'EXERCISE', required: false },
      modules[2],
    ] as Array<CourseModule>;
    const started = new Set(['m0', 'o1', 'm2']);

    expect(getResumeModule(withOptional, { lastAccessedModule: { uuid: 'm0' } }, new Set(['m0']), started)).toBe(
      withOptional[2],
    );
    expect(getResumeModule(withOptional, { lastAccessedModule: { uuid: 'gone' } }, new Set(['m0']), started)).toBe(
      withOptional[2],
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

  it('does not round a share above none or below all to 0% or 100%', () => {
    expect(formatPercentage((1 / 3885) * 100)).toBe('0.026%');
    expect(formatPercentage((3884 / 3885) * 100)).toBe('99.974%');
    expect(formatPercentage((1 / 2000000) * 100)).toBe('0.001%');
    expect(formatPercentage((199999 / 200000) * 100)).toBe('99.999%');
    expect(formatPercentage(0)).toBe('0%');
    expect(formatPercentage(100)).toBe('100%');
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

describe('isOptional', () => {
  it('calls a module optional only in a course with required modules', () => {
    expect(isOptional([{ required: true }, { required: false }], { required: false })).toBe(true);
    expect(isOptional([{ required: false }], { required: false })).toBe(false);
    expect(isOptional([{ required: true }], { required: true })).toBe(false);
  });
});

describe('isExternalUrl', () => {
  it('tells an address on another site from one on this site or one that is not an address', () => {
    expect(isExternalUrl('https://example.org/video.mp4')).toBe(true);
    expect(isExternalUrl('/openmrs/ws/rest/v1/training/media/1')).toBe(false);
    expect(isExternalUrl('http://[invalid')).toBe(false);
  });
});

describe('toDateString', () => {
  it('writes the year in four digits, as the server reads it', () => {
    expect(toDateString(new Date(2026, 11, 31))).toBe('2026-12-31');
    const twoDigitYear = new Date(2026, 0, 1);
    twoDigitYear.setFullYear(99);
    expect(toDateString(twoDigitYear)).toBe('0099-01-01');
  });
});

describe('getMediaUrl', () => {
  it('links an uploaded file or a web address, and nothing that could run script', () => {
    expect(getMediaUrl({ uuid: 'm1' })).toMatch(/\/training\/media\/m1$/);
    expect(getMediaUrl({ url: 'HTTPS://example.org/a.png' })).toBe('HTTPS://example.org/a.png');
    expect(getMediaUrl({ url: 'JaVaScRiPt:alert(1)' })).toBeUndefined();
    expect(getMediaUrl({ url: 'https://example.org/a b.png' })).toBeUndefined();
    expect(getMediaUrl({ url: 'https://' })).toBeUndefined();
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

  it('takes overdue from the server, which tells it by the day in its time zone', () => {
    const open = { lastAccessedModule: { uuid: 'm1' }, dateDue: '2026-12-30' } as AssignedEnrollment;

    expect(getEnrollmentStatus({ ...open, overdue: false })).toBe('IN_PROGRESS');
    expect(getEnrollmentStatus({ ...open, overdue: true })).toBe('OVERDUE');
  });
});

describe('settleWithLimit', () => {
  it('runs at most the limit at a time and gives every result in order', async () => {
    let running = 0;
    let mostRunning = 0;
    const task = async (item: number) => {
      running++;
      mostRunning = Math.max(mostRunning, running);
      await new Promise((resolve) => setTimeout(resolve, item % 3));
      running--;
      if (item === 5) {
        throw new Error('Item 5 failed');
      }
      return item * 10;
    };

    const results = await settleWithLimit(
      Array.from({ length: 12 }, (_, index) => index),
      4,
      task,
    );

    expect(mostRunning).toBe(4);
    expect(results).toHaveLength(12);
    expect(results[0]).toEqual({ status: 'fulfilled', value: 0 });
    expect(results[11]).toEqual({ status: 'fulfilled', value: 110 });
    expect(results[5]).toEqual({ status: 'rejected', reason: new Error('Item 5 failed') });
  });
});

describe('isWebAddress', () => {
  it('takes only the http and https addresses that the server takes', () => {
    expect(isWebAddress('https://example.org/a_b-c.png?size=2&x=%20#top')).toBe(true);
    expect(isWebAddress('javascript:alert(1)')).toBe(false);
    for (const refused of [
      'https://e.org/صورة.png',
      'https://e.org/a|b',
      'https://e.org/{x}',
      'https://e.org/100%',
      'https://e.org/a b',
    ]) {
      expect(isWebAddress(refused)).toBe(false);
    }
  });
});
