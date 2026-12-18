import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll, useSession } from '@openmrs/esm-framework';
import { useEnrollment, useEnrollments } from './enrollment.resource';
import { topLevelFields } from './representation.test-utils';

const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);

/** The representation a hook asked for. Searches return only uuid and display unless they ask for more. */
function requestedRepresentation() {
  const url = mockUseOpenmrsFetchAll.mock.calls[0][0] as string;
  return new URLSearchParams(url.split('?')[1]).get('v') ?? '';
}

describe('enrollment requests', () => {
  it.each<[string, () => unknown]>([
    ['useEnrollments', () => useEnrollments()],
    ['useEnrollment', () => useEnrollment('course-uuid')],
  ])('%s asks for every enrollment field the screens read', (_, hook) => {
    vi.mocked(useSession).mockReturnValue({ user: { uuid: 'user-uuid' } } as ReturnType<typeof useSession>);
    mockUseOpenmrsFetchAll.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsFetchAll>);
    renderHook(hook);

    expect(topLevelFields(requestedRepresentation())).toEqual(
      expect.arrayContaining(['uuid', 'course', 'completedAt', 'progressPercentage', 'lastAccessedModule']),
    );
  });
});
