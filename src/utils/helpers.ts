import { type TFunction } from 'i18next';
import { formatDate, formatDuration, getLocale, parseDate, restBaseUrl } from '@openmrs/esm-framework';
import {
  type AssignedEnrollment,
  type CourseDetail,
  type CourseEnrollment,
  type CourseModule,
  type EnrollmentStatus,
  type LocalizedMedia,
  type LocalizedText,
  type MediaSource,
  type UserWithPerson,
} from '../types';

/**
 * Reads a date from the server. REST representations give dates as ISO 8601 text, with an offset such as "+0000" that
 * not every browser parses, and the analytics give them as epoch milliseconds.
 */
export function toDate(date: string | number): Date {
  return typeof date === 'number' ? new Date(date) : parseDate(date);
}

/** Whether a text has an English version, which the content schemas require and other languages fall back to. */
export function hasEnglish(text: LocalizedText | undefined): boolean {
  return Boolean(text?.en?.trim());
}

/**
 * Formats a date from the server without its time, or a dash when there is none. Always as a date, not "Today", so
 * that dates in a table or a sentence look alike.
 */
export function formatOptionalDate(date: string | number | undefined): string {
  if (!date) {
    return '-';
  }
  return formatDate(toDate(date), { time: false, noToday: true });
}

/** The character before the decimals of a number, by default in the user's language. */
export function getDecimalSeparator(locale = getLocale()): string {
  return new Intl.NumberFormat(locale).formatToParts(1.5).find((part) => part.type === 'decimal').value;
}

/** Formats a number as the user's language writes it: "1,234.5", "1 234,5". */
export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(getLocale(), options).format(value);
}

/**
 * Marks a name put into a sentence as a text of its own, so that a name in one direction inside a sentence in the
 * other, such as an English course name in a Hebrew question, keeps the punctuation around it in place.
 */
export function isolate(text: string): string {
  return `\u2068${text}\u2069`;
}

/** Names the buttons of a Carbon dropdown or combo box in the user's language, as its translateWithId. */
export function translateListBox(t: TFunction): (id: string) => string {
  const labels: Record<string, string> = {
    'open.menu': t('openMenu', 'Open menu'),
    'close.menu': t('closeMenu', 'Close menu'),
    'clear.selection': t('clearSelection', 'Clear selection'),
  };
  return (id) => labels[id];
}

/** Words the character counter of a Carbon text area in the user's language, as its translateWithId. */
export function translateCharacterCounter(t: TFunction) {
  return (id: string, args?: { count: number; maxCount: number }): string => {
    switch (id) {
      case 'carbon.text-area.counter.characters.remaining':
        return t('charactersLeft', '{{count}} characters left', {
          count: args?.count,
          defaultValue_one: '{{count}} character left',
        });
      case 'carbon.text-area.counter.characters.max-reached':
        return t('characterLimitReached', 'Character limit reached');
      case 'carbon.text-area.counter.characters.limit':
        return t('characterLimit', 'Character limit: {{limit}}', { limit: formatNumber(args?.maxCount) });
    }
  };
}

/** Joins items as the user's language writes a list: "A, B, and C", "A، B و C", "A、B和C". */
export function formatList(items: Array<string>, options?: Intl.ListFormatOptions): string {
  return new Intl.ListFormat(getLocale(), options).format(items);
}

/**
 * Makes a text comparable for searching: lowercase and without accents, so that "evaluation" finds "Évaluation".
 * Scripts without case or accents are left as they are.
 */
export function toSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLocaleLowerCase(getLocale())
    .trim();
}

/**
 * Whether two answer texts are the same answer by the server's rule: the same text once composed (NFC), stripped of
 * surrounding white space and lowercased.
 */
export function isSameAnswer(a: string, b: string): boolean {
  return a?.normalize('NFC').trim().toLowerCase() === b?.normalize('NFC').trim().toLowerCase();
}

/** A percentage from 0 to 100, rounded to one decimal and written as the user's language writes it: "66.7%", "66,7 %". */
export function formatPercentage(value: number): string {
  // A share that one decimal would round to 0% or 100% gets more decimals, so that 1 of 4,000 does not read as none,
  // and one that even three would round there shows the nearest share that is not.
  const isNearEnd = (value > 0 && value < 0.05) || (value >= 99.95 && value < 100);
  const shown = isNearEnd ? Math.min(Math.max(Math.round(value * 1000) / 1000, 0.001), 99.999) : value;
  return new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: isNearEnd ? 3 : 1 }).format(
    shown / 100,
  );
}

/** A score as a percentage, or a dash for none. */
export function formatScore(score: number | null | undefined): string {
  return score != null ? formatPercentage(score) : '-';
}

/** The name of a user's person, or their username where the server gives no person. */
export function getPersonName(user: UserWithPerson): string {
  return user.person?.display ?? user.display;
}

/** A user's name with the username, as students can share a name. */
export function getNameWithUsername(t: TFunction, user: UserWithPerson): string {
  return user.person
    ? t('nameWithUsername', '{{name}} ({{username}})', {
        name: isolate(user.person.display),
        username: isolate(user.display),
        interpolation: { escapeValue: false },
      })
    : user.display;
}

/** Yes or No for whether a student passed, or undefined for a course without a pass mark or not completed yet. */
export function formatPassed(t: TFunction, passed: boolean | null | undefined): string | undefined {
  if (passed == null) {
    return undefined;
  }
  return formatYesNo(t, passed);
}

export function formatYesNo(t: TFunction, value: boolean): string {
  return value ? t('yes', 'Yes') : t('no', 'No');
}

/** The day of a date in the user's time zone, as the server takes a day: "2026-12-31". */
export function toDateString(date: Date): string {
  const pad = (number: number) => String(number).padStart(2, '0');
  // Four digits, as the server reads a year, also for a two-digit year typed into a date picker.
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Sorts due dates, such as "2026-12-31", the soonest first and none last. A due date is a day, so the strings compare in
 * date order.
 */
export function compareDueDates(a: string | null | undefined, b: string | null | undefined): number {
  return (a ?? '\uffff').localeCompare(b ?? '\uffff');
}

/** The end of the day a course is due, such as "2026-12-31", in the user's time zone: it is due through that day. */
export function parseDueDate(dateDue: string): Date {
  const [year, month, day] = dateDue.split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999);
}

/** Whether the day is before today, which the server refuses as a due date. */
export function isPastDay(date: Date | null): boolean {
  return date != null && toDateString(date) < toDateString(new Date());
}

/** Whether the certificate has expired or does within 30 days, from when its course can be taken again. */
export function isExpiring(dateExpires: string | null | undefined): boolean {
  const today = new Date();
  return (
    dateExpires != null &&
    dateExpires <= toDateString(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30))
  );
}

/** Whether the student completed the course and has its certificate, which they can lose by a manager revoking it. */
export function hasCertificate(
  enrollment: Pick<CourseEnrollment | CourseDetail, 'dateCompleted' | 'passed' | 'revoked'> | null | undefined,
): boolean {
  // Without a pass mark, passed is null and completing the course is enough.
  return Boolean(enrollment?.dateCompleted) && enrollment.passed !== false && !enrollment.revoked;
}

/** A date written out, such as "20 December 2026", for a certificate. */
export function formatLongDate(date: string): string {
  return new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long' }).format(parseDate(date));
}

/**
 * Formats a number of minutes, which may have a fraction, in the user's locale, such as "1 hr, 35 min" or "40 sec".
 * Only the units that are not zero are passed, so that a time under a minute is in seconds alone.
 */
export function formatMinutes(minutes: number): string {
  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds === 0) {
    // DurationFormat gives an empty string when every unit is zero.
    return formatDuration({ seconds: 0 }, { style: 'short', secondsDisplay: 'always' });
  }
  const units = {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
  return formatDuration(Object.fromEntries(Object.entries(units).filter(([, value]) => value > 0)), {
    style: 'short',
  });
}

/**
 * Returns the text in the language, such as "fr-CA", or else in its base language, such as "fr", or else in English,
 * or else in any language there is.
 */
export function getLocalizedText(language: string, localizedContent: LocalizedText | undefined): string {
  const textLanguage = getTextLanguage(language, localizedContent);
  return textLanguage ? localizedContent[textLanguage] : '';
}

/** Returns the language getLocalizedText takes the text from, or undefined if there is no text. */
export function getTextLanguage(language: string, localizedContent: LocalizedText | undefined): string | undefined {
  if (!localizedContent) {
    return undefined;
  }
  const baseLanguage = language?.split(/[-_]/)[0];
  return [language, baseLanguage, 'en', ...Object.keys(localizedContent)].find((key) => key && localizedContent[key]);
}

/** Formats a file size in the user's locale, such as "2.4 MB". */
export function formatFileSize(bytes: number): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];
  let index = Math.min(Math.floor(Math.log10(Math.max(bytes, 1)) / 3), units.length - 1);
  // Rounding to one decimal can carry a size into the next unit: 999,999 bytes would show as 1,000 kB.
  if (index > 0 && index < units.length - 1 && bytes / 1000 ** index >= 999.95) {
    index++;
  }
  return new Intl.NumberFormat(getLocale(), {
    style: 'unit',
    unit: units[index],
    // The short form of byte has no plural in English: "591 byte".
    unitDisplay: index === 0 ? 'long' : 'short',
    maximumFractionDigits: index === 0 ? 0 : 1,
  }).format(bytes / 1000 ** index);
}

/**
 * Adds the student's username to the name of something they create, as the server expects, so that several students
 * can do the same task on one server. A user without a username, such as the admin account, signs in with the system
 * ID, so that one stands in.
 */
export function withUsername(name: string, user: { username: string; systemId: string } | undefined): string {
  return `${name} - ${user?.username?.trim() ? user.username : user?.systemId}`;
}

/**
 * Whether the address is a web address, the only kind the server takes for a linked media file: any other, such as a
 * javascript: one, could run script when it is opened.
 */
export function isWebAddress(url: string | undefined): boolean {
  // Only the characters a URI may have, as the server checks: a space or a letter outside ASCII is left for the browser
  // to encode, but the server refuses it.
  if (url == null || !/^https?:\/\/(?:[\w\-.~:/?#[\]@!$&'()*+,;=]|%[0-9a-f]{2})+$/i.test(url)) {
    return false;
  }
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

/** The media with the file for the language in place of its own, if there is one. */
export function getLocalizedMedia<T extends LocalizedMedia>(language: string, media: T): T {
  const localized = media.languages?.[language] ?? media.languages?.[language?.split(/[-_]/)[0]];
  return localized ? { ...media, uuid: localized.uuid, url: localized.url } : media;
}

/** The address of a lesson's or exercise's media file: an uploaded file by its uuid, or else a web address. */
export function getMediaUrl({ uuid, url }: MediaSource) {
  if (uuid) {
    return `${window.openmrsBase}${restBaseUrl}/training/media/${uuid}`;
  }
  return isWebAddress(url) ? url : undefined;
}

/**
 * Whether an address is on another site than this OpenMRS, which the server's Content Security Policy may keep the
 * browser from loading.
 */
export function isExternalUrl(url: string): boolean {
  // URL.canParse is missing in browsers from before 2023.
  try {
    return new URL(url, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function isValidUUID(value: string): boolean {
  return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(value);
}

interface RestErrorBody {
  error?: {
    message?: string;
    globalErrors?: Array<{ message: string }>;
    fieldErrors?: Record<string, Array<{ message: string }>>;
  };
}

/**
 * Returns the message of a REST error response, with the reasons a validation error gives, a message that the server
 * could not be reached when the request never got an answer, or a message that the error is unknown for any other
 * error.
 */
export function getErrorMessage(t: TFunction, error: unknown): string {
  if (isNetworkError(error)) {
    return t('networkError', 'The server could not be reached. Check your connection and try again.');
  }
  const restError = (error as { responseBody?: RestErrorBody })?.responseBody?.error;
  if (!restError?.message) {
    return t('unknownError', 'An unknown error occurred');
  }
  const reasons = [...(restError.globalErrors ?? []), ...Object.values(restError.fieldErrors ?? {}).flat()].map(
    (reason) => reason.message,
  );
  // Core reports some service errors as a list, such as "[Username admin is already in use.]".
  return reasons.length > 0 ? reasons.join(' ') : restError.message.replace(/^\[(.*)\]$/s, '$1');
}

/**
 * Whether a request failed without an answer, such as when the connection is lost. fetch then rejects with a TypeError,
 * whose message each browser words differently.
 */
function isNetworkError(error: unknown): boolean {
  return error instanceof TypeError && (/fetch|network|load failed/i.test(error.message) || !navigator.onLine);
}

/** The HTTP status of a failed request, if the server answered. */
export function getResponseStatus(error: unknown): number | undefined {
  return (error as { response?: { status?: number } })?.response?.status;
}

/**
 * Whether the server refused a request for a reason it gives, which trying again does not change, unlike a lost
 * connection or a server error.
 */
export function isRefusal(error: unknown): boolean {
  const status = getResponseStatus(error);
  return (
    status >= 400 && status < 500 && Boolean((error as { responseBody?: RestErrorBody })?.responseBody?.error?.message)
  );
}

/** Whether the server refused a save because someone else saved the item after it was read. */
export function isConflict(error: unknown): boolean {
  return getResponseStatus(error) === 409;
}

/** Whether a request failed because the server has no such item, or does not show it to the user. */
export function isNotFoundError(error: unknown): boolean {
  return getResponseStatus(error) === 404;
}

/**
 * Returns the message for a failed upload. A proxy in front of OpenMRS, such as the O3 gateway, refuses a file
 * larger than its own limit before OpenMRS sees it, and its reply carries no message.
 */
export function getUploadErrorMessage(t: TFunction, error: unknown): string {
  if (getResponseStatus(error) === 413) {
    return t(
      'fileTooLargeForServer',
      'The file is larger than the server accepts. An administrator can raise the upload limit.',
    );
  }
  return getErrorMessage(t, error);
}

/**
 * The label of the button that opens a course the student is enrolled in. A course is under way once a module has been
 * opened, as its status says.
 */
export function getCourseActionLabel(
  t: TFunction,
  enrollment: Pick<CourseEnrollment, 'dateCompleted' | 'progressPercentage' | 'lastAccessedModule'>,
): string {
  if (enrollment.dateCompleted) {
    return t('reviewCourse', 'Review course');
  }
  return enrollment.progressPercentage > 0 || enrollment.lastAccessedModule
    ? t('continueCourse', 'Continue course')
    : t('startCourse', 'Start course');
}

/** Whether students can enroll in the course. */
export function isOpen(course: { published?: boolean; retired?: boolean; superseded?: boolean }): boolean {
  return Boolean(course.published && !course.retired && !course.superseded);
}

/** Whether a course is open to students, or why it is not. */
export function getCourseStatusLabel(
  t: TFunction,
  course: { published?: boolean; retired?: boolean; superseded?: boolean },
): string {
  if (course.retired) {
    return t('retired', 'Retired');
  }
  if (course.superseded) {
    return t('replaced', 'Replaced');
  }
  return course.published ? t('published', 'Published') : t('unpublished', 'Unpublished');
}

/**
 * What tells apart the courses in a list: whether each is open to students, and which revision it is once it has more
 * than one.
 */
export function getCourseDetailLabel(
  t: TFunction,
  course: { published?: boolean; retired?: boolean; superseded?: boolean; revision?: number },
): string {
  const status = getCourseStatusLabel(t, course);
  return course.revision > 1 || course.superseded
    ? t('courseStatusAndRevision', '{{status}}, revision {{number}}', { status, number: course.revision })
    : status;
}

/** Whether the enrollment is a manager's try-out of a course published since, which enrolling turns into a real one. */
export function isTryOutOfPublishedCourse(
  course: { published?: boolean; retired?: boolean; superseded?: boolean },
  enrollment: Pick<CourseEnrollment, 'test'> | null | undefined,
): boolean {
  return Boolean(enrollment?.test && isOpen(course));
}

export function getModuleUrl(courseUuid: string, module: CourseModule) {
  const contentUuid = module.moduleType === 'LESSON' ? module.lesson?.uuid : module.exercise?.uuid;
  return `${window.spaBase}/training/courses/${courseUuid}/${module.moduleType.toLowerCase()}/${contentUuid}`;
}

/**
 * The module a student continues a course with: the one they opened last while it is not completed. Once it is, the
 * next one after it that they must do or are reading, without the optional ones they skipped, if it is open. Otherwise,
 * as when the module opened last has left the course or is locked again, the first required one they have not
 * completed, or else the first one. An optional exercise opened but not answered stays incomplete, so it counts as
 * skipped. A review of a completed course starts at the first module.
 */
export function getResumeModule(
  modules: CourseModule[],
  enrollment: Pick<CourseEnrollment, 'lastAccessedModule' | 'dateCompleted'>,
  completedModuleUuids: Set<string>,
  startedModuleUuids: Set<string>,
) {
  if (enrollment.dateCompleted != null) {
    return modules[0];
  }
  const lastIndex = modules.findIndex((module) => module.uuid === enrollment.lastAccessedModule?.uuid);
  const isIncomplete = (module: CourseModule) => !completedModuleUuids.has(module.uuid);
  if (lastIndex !== -1 && canOpenModule(modules, lastIndex, completedModuleUuids, startedModuleUuids)) {
    const last = modules[lastIndex];
    if (isIncomplete(last)) {
      return last;
    }
    const nextIndex = modules.findIndex(
      (module, index) =>
        index > lastIndex &&
        isIncomplete(module) &&
        (module.required || (module.moduleType === 'LESSON' && startedModuleUuids.has(module.uuid))),
    );
    if (nextIndex !== -1 && canOpenModule(modules, nextIndex, completedModuleUuids, startedModuleUuids)) {
      return modules[nextIndex];
    }
  }
  return modules.find((module) => module.required && isIncomplete(module)) ?? modules.find(isIncomplete) ?? modules[0];
}

/**
 * Tells whether the server opens the module at the index: every required module before it must be completed, and a
 * started lesson before it completes when the student opens a later module. An exercise completes only once answered.
 */
export function canOpenModule(
  modules: CourseModule[],
  index: number,
  completedModuleUuids: Set<string>,
  startedModuleUuids: Set<string>,
) {
  return modules
    .slice(0, index)
    .every(
      (module) =>
        !module.required ||
        completedModuleUuids.has(module.uuid) ||
        (module.moduleType === 'LESSON' && startedModuleUuids.has(module.uuid)),
    );
}

/** The status that the report of assigned training filters by: an open course past its due date is overdue. */
export function getEnrollmentStatus(enrollment: AssignedEnrollment): EnrollmentStatus {
  if (enrollment.dateCompleted) {
    return hasCertificate(enrollment) ? 'COMPLETED' : 'NOT_PASSED';
  }
  if (enrollment.overdue) {
    return 'OVERDUE';
  }
  return enrollment.lastAccessedModule ? 'IN_PROGRESS' : 'NOT_STARTED';
}

/**
 * Whether the student's first answer to the module's exercise counts toward the course score: the score counts the
 * required exercises, or every exercise in a course without required modules.
 */
export function countsTowardScore(modules: Array<Pick<CourseModule, 'required'>>, module: CourseModule): boolean {
  return module.moduleType === 'EXERCISE' && (module.required || !modules.some((other) => other.required));
}

/** Whether the module is optional: the course has required modules and this is not one, as without any all count. */
export function isOptional(modules: Array<Pick<CourseModule, 'required'>>, module: Pick<CourseModule, 'required'>) {
  return !module.required && modules.some((other) => other.required);
}

/** Whether some of the modules have no time estimate, which the course's estimate then leaves out. */
export function hasPartialEstimate(
  modules: Array<{ lesson?: { estimatedMinutes?: number }; exercise?: { estimatedMinutes?: number } }> = [],
): boolean {
  return modules.some((module) => (module.lesson ?? module.exercise)?.estimatedMinutes == null);
}

/**
 * Runs the task for each item, at most `limit` at a time, and gives each result in the items' order as
 * Promise.allSettled does. Each request to the server holds one of its database connections while it waits.
 */
export async function settleWithLimit<T, R>(
  items: Array<T>,
  limit: number,
  task: (item: T) => Promise<R>,
): Promise<Array<PromiseSettledResult<R>>> {
  const results: Array<PromiseSettledResult<R>> = new Array(items.length);
  let next = 0;
  const work = async () => {
    while (next < items.length) {
      const index = next++;
      try {
        results[index] = { status: 'fulfilled', value: await task(items[index]) };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, work));
  return results;
}
