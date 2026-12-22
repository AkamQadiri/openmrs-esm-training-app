import { restBaseUrl, useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type CourseCompletion } from '../types';

const completionUrl = `${restBaseUrl}/training/completion`;
/** The fields the app reads; a search would otherwise return only uuid and display. */
const completionRepresentation =
  'custom:(uuid,verificationCode,user:(uuid,display,person:(display)),course:(uuid,display),dateCompleted,score,passMark,passed)';

/** Finds the completion record with the verification code, or null when there is none. */
export function useCompletionByCode(code: string) {
  const url = code ? `${completionUrl}?${new URLSearchParams({ code, v: completionRepresentation })}` : null;
  const { data, ...rest } = useOpenmrsSWR<{ results: Array<CourseCompletion> }>(url);
  return { completion: data ? (data.data.results[0] ?? null) : undefined, ...rest };
}

/** Fetches every course completion of the user, the newest first, including those from before a reset. */
export function useUserCompletions(userUuid: string | undefined) {
  const url = userUuid
    ? `${completionUrl}?${new URLSearchParams({ user: userUuid, v: completionRepresentation })}`
    : null;
  const { data, ...rest } = useOpenmrsFetchAll<CourseCompletion>(url);
  return { completions: data ?? [], ...rest };
}
