import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll } from '@openmrs/esm-framework';
import { useExerciseAttempts } from './attempt.resource';
import { requestedFields } from './representation.test-utils';

const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);

describe('useExerciseAttempts', () => {
  it('asks for every attempt field the exercise screen reads, the submitted response included', () => {
    mockUseOpenmrsFetchAll.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsFetchAll>);
    renderHook(() => useExerciseAttempts('enrollment-uuid', 'exercise-uuid'));

    expect(requestedFields(mockUseOpenmrsFetchAll.mock.calls[0][0] as string)).toEqual(
      expect.arrayContaining([
        'uuid',
        'exercise',
        'status',
        'correct',
        'feedback',
        'allowRetry',
        'response',
        'correctAnswer',
      ]),
    );
  });
});
