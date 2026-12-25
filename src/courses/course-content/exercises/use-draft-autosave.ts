import { useEffect, useRef, useState } from 'react';
import { saveDraftResponse } from '../../../resources/attempt.resource';

/** How long after the last change an unfinished answer is saved. */
const SAVE_DELAY_MILLIS = 1000;

interface DraftAutosave {
  enrollmentUuid: string;
  /** The open attempt, or undefined while there is none, such as while its answer is being submitted. */
  attemptUuid: string | undefined;
  /** What the student entered so far, or null before they enter anything. */
  response: unknown;
  /** The answer the server has. */
  savedResponse: unknown;
  onSaved: (attemptUuid: string, response: unknown) => void;
  /** Called when the server turns out to have another answer, such as from another tab, and none here is unsaved. */
  onNewerDraft: () => void;
}

/** Whether the answer holds anything. Some inputs report an empty one as soon as they show. */
function isBlank(response: unknown): boolean {
  return response != null && typeof response === 'object'
    ? Object.values(response).every(isBlank)
    : response == null || response === '';
}

function isSameAnswer(a: unknown, b: unknown) {
  return (isBlank(a) && isBlank(b)) || JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Saves what the student has entered a moment after each change, and at once when they leave, so that they can go on
 * later. Tells whether the last save worked, or null before one.
 */
export function useDraftAutosave({
  enrollmentUuid,
  attemptUuid,
  response,
  savedResponse,
  onSaved,
  onNewerDraft,
}: DraftAutosave) {
  const [result, setResult] = useState<{ attemptUuid: string; isSaved: boolean } | null>(null);
  const unsaved = useRef<Pick<DraftAutosave, 'enrollmentUuid' | 'attemptUuid' | 'response' | 'onSaved'> | null>(null);
  /** The answer on its way to the server, if any. */
  const sending = useRef<{ response: unknown } | null>(null);
  /** The answer of the attempt that the inputs started from or that was last saved from here. */
  const known = useRef<{ attemptUuid?: string; response?: unknown }>({});

  // One at a time, so that an older answer cannot arrive last. What changes meanwhile is saved next.
  const saveNext = async () => {
    const draft = unsaved.current;
    if (!draft || sending.current) {
      return;
    }
    unsaved.current = null;
    sending.current = draft;
    let isSaved = true;
    try {
      await saveDraftResponse(draft.enrollmentUuid, draft.attemptUuid, draft.response);
      known.current = draft;
      draft.onSaved(draft.attemptUuid, draft.response);
    } catch {
      isSaved = false;
    }
    sending.current = null;
    setResult({ attemptUuid: draft.attemptUuid, isSaved });
    saveNext();
  };

  // When the student leaves.
  useEffect(
    () => () => {
      saveNext();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    unsaved.current = null;
    const serverResponse = sending.current ? sending.current.response : savedResponse;
    if (!attemptUuid || response == null || isSameAnswer(response, serverResponse)) {
      return;
    }
    unsaved.current = { enrollmentUuid, attemptUuid, response, onSaved };
    const timer = setTimeout(saveNext, SAVE_DELAY_MILLIS);
    return () => clearTimeout(timer);
    // Only a change of the answer needs saving, not the reply to the save.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptUuid, response]);

  const savedKey = JSON.stringify(savedResponse);
  useEffect(() => {
    if (!attemptUuid) {
      return;
    }
    const before = known.current;
    known.current = { attemptUuid, response: savedResponse };
    if (
      before.attemptUuid === attemptUuid &&
      !isSameAnswer(savedResponse, before.response) &&
      (response == null || isSameAnswer(response, before.response))
    ) {
      onNewerDraft();
    }
    // Only when the server's answer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptUuid, savedKey]);

  return result && result.attemptUuid === attemptUuid ? result.isSaved : null;
}
