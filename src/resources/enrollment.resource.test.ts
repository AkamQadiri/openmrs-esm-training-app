import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll, useSession } from '@openmrs/esm-framework';
import { useEnrollment, useEnrollments, useFirstTryResults, useStudentModuleRecords } from './enrollment.resource';
import { requestedFields } from './representation.test-utils';

const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);

describe('enrollment requests', () => {
  it.each<[string, () => unknown]>([
    ['useEnrollments', () => useEnrollments()],
    ['useEnrollment', () => useEnrollment('course-uuid')],
  ])('%s asks for every enrollment field the screens read', (_, hook) => {
    vi.mocked(useSession).mockReturnValue({ user: { uuid: 'user-uuid' } } as ReturnType<typeof useSession>);
    mockUseOpenmrsFetchAll.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsFetchAll>);
    renderHook(hook);

    expect(requestedFields(mockUseOpenmrsFetchAll.mock.calls[0][0] as string)).toEqual(
      expect.arrayContaining(['uuid', 'course', 'dateCompleted', 'progressPercentage', 'lastAccessedModule']),
    );
  });

  it('counts the first graded answer to each exercise, whatever order the attempts come in', () => {
    mockUseOpenmrsFetchAll.mockReturnValue({
      data: [
        { exercise: { uuid: 'e1' }, attemptNumber: 2, correct: true },
        { exercise: { uuid: 'e1' }, attemptNumber: 1, correct: false },
        { exercise: { uuid: 'e2' }, attemptNumber: 1, correct: null },
        { exercise: { uuid: 'e2' }, attemptNumber: 2, correct: true },
      ],
      isLoading: false,
    } as ReturnType<typeof useOpenmrsFetchAll>);

    const { result } = renderHook(() => useFirstTryResults('enrollment-uuid'));

    expect(result.current.firstTryResults).toEqual(
      new Map([
        ['e1', false],
        ['e2', true],
      ]),
    );
  });

  it('gathers the problems of an attempt from its questions, which the server sends as null for other types', () => {
    mockUseOpenmrsFetchAll.mockImplementation(
      (url: string) =>
        ({
          data: url.includes('/attempt')
            ? [
                {
                  uuid: 'a1',
                  exercise: { uuid: 'e1' },
                  attemptNumber: 1,
                  correct: false,
                  evaluationErrors: null,
                  questions: null,
                },
                {
                  uuid: 'a2',
                  exercise: { uuid: 'e2' },
                  attemptNumber: 1,
                  correct: false,
                  evaluationErrors: ['One'],
                  questions: [
                    { id: 'q1', evaluationErrors: null },
                    { id: 'q2', evaluationErrors: ['Two'] },
                  ],
                },
              ]
            : [],
        }) as ReturnType<typeof useOpenmrsFetchAll>,
    );

    const { attemptsByExercise } = renderHook(() => useStudentModuleRecords('enrollment-uuid')).result.current;

    expect(attemptsByExercise('e1')).toEqual([{ uuid: 'a1', correct: false, problems: [] }]);
    expect(attemptsByExercise('e2')).toEqual([{ uuid: 'a2', correct: false, problems: ['One', 'Two'] }]);
  });
});
