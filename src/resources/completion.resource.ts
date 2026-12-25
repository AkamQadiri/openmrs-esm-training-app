import { openmrsFetch, restBaseUrl, useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type CourseCompletion } from '../types';

const completionUrl = `${restBaseUrl}/training/completion`;
/** The fields the app reads; a search would otherwise return only uuid and display. */
const completionRepresentation =
  'custom:(uuid,verificationCode,user:(uuid,display,person:(display)),course:(uuid,display),dateCompleted,score,' +
  'passMark,passed,status,dateExpires,revokeReason)';

/** Finds the completion record with the verification code, or null when there is none. */
export function useCompletionByCode(code: string) {
  const url = code ? `${completionUrl}?${new URLSearchParams({ code, v: completionRepresentation })}` : null;
  const { data, ...rest } = useOpenmrsSWR<{ results: Array<CourseCompletion> }>(url);
  return { completion: data ? (data.data.results[0] ?? null) : undefined, ...rest };
}

/** Fetches the completion record of a certificate. */
export function useCompletion(uuid: string) {
  const { data, ...rest } = useOpenmrsSWR<CourseCompletion>(`${completionUrl}/${uuid}?v=${completionRepresentation}`);
  return { completion: data?.data, ...rest };
}

/** Fetches every course completion of the user, the newest first, including those from before a reset. */
export function useUserCompletions(userUuid: string | undefined) {
  const url = userUuid
    ? `${completionUrl}?${new URLSearchParams({ user: userUuid, v: completionRepresentation })}`
    : null;
  const { data, ...rest } = useOpenmrsFetchAll<CourseCompletion>(url);
  return { completions: data ?? [], ...rest };
}

/** Revokes the certificate for the reason, which the student and those who may see completion records can read. */
export function revokeCertificate(completionUuid: string, revokeReason: string) {
  return updateCompletion(completionUuid, { revoked: true, revokeReason });
}

export function restoreCertificate(completionUuid: string) {
  return updateCompletion(completionUuid, { revoked: false });
}

function updateCompletion(completionUuid: string, body: { revoked: boolean; revokeReason?: string }) {
  return openmrsFetch<CourseCompletion>(`${completionUrl}/${completionUuid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}
