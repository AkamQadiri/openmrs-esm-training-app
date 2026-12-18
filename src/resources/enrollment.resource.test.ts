import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll, useSession } from '@openmrs/esm-framework';
import { useEnrollment, useEnrollments } from './enrollment.resource';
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
});
