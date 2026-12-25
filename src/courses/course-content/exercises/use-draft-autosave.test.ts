import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { saveDraftResponse } from '../../../resources/attempt.resource';
import { useDraftAutosave } from './use-draft-autosave';

vi.mock('../../../resources/attempt.resource', () => ({ saveDraftResponse: vi.fn() }));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it('saves again what the student went back to while another answer was being saved', async () => {
  const replies: Array<() => void> = [];
  vi.mocked(saveDraftResponse).mockImplementation(() => new Promise((resolve) => replies.push(resolve as () => void)));
  const { rerender } = renderHook(
    ({ response }) =>
      useDraftAutosave({
        enrollmentUuid: 'enrollment',
        attemptUuid: 'attempt',
        response,
        savedResponse: 'A',
        onSaved: vi.fn(),
        onNewerDraft: vi.fn(),
      }),
    { initialProps: { response: 'A' } },
  );

  rerender({ response: 'B' });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  rerender({ response: 'A' });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(vi.mocked(saveDraftResponse).mock.calls.map(([, , draft]) => draft)).toEqual(['B']);

  await act(async () => replies[0]());
  expect(vi.mocked(saveDraftResponse).mock.calls.map(([, , draft]) => draft)).toEqual(['B', 'A']);
});

it('starts over from a newer draft of the server, unless something here is unsaved', async () => {
  const onNewerDraft = vi.fn();
  vi.mocked(saveDraftResponse).mockReset().mockResolvedValue(undefined);
  const { rerender } = renderHook(
    ({ response, savedResponse }) =>
      useDraftAutosave({
        enrollmentUuid: 'enrollment',
        attemptUuid: 'attempt',
        response,
        savedResponse,
        onSaved: vi.fn(),
        onNewerDraft,
      }),
    { initialProps: { response: 'A', savedResponse: 'A' } },
  );

  // Saved from here.
  rerender({ response: 'B', savedResponse: 'A' });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  rerender({ response: 'B', savedResponse: 'B' });
  // Saved elsewhere, while something else was entered here.
  rerender({ response: 'C', savedResponse: 'B' });
  rerender({ response: 'C', savedResponse: 'D' });
  expect(onNewerDraft).not.toHaveBeenCalled();

  await act(() => vi.advanceTimersByTimeAsync(1000));
  rerender({ response: 'C', savedResponse: 'C' });
  rerender({ response: 'C', savedResponse: 'E' });
  expect(onNewerDraft).toHaveBeenCalledTimes(1);
});

it('saves nothing before the student has entered anything', async () => {
  vi.mocked(saveDraftResponse).mockReset();
  renderHook(() =>
    useDraftAutosave({
      enrollmentUuid: 'enrollment',
      attemptUuid: 'attempt',
      response: { answers: { q1: {} } },
      savedResponse: null,
      onSaved: vi.fn(),
      onNewerDraft: vi.fn(),
    }),
  );
  await act(() => vi.advanceTimersByTimeAsync(1000));

  expect(saveDraftResponse).not.toHaveBeenCalled();
});
