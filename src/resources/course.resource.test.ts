import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll, useOpenmrsInfinite } from '@openmrs/esm-framework';
import { useAllCourses, usePublishedCourses } from './course.resource';
import { topLevelFields } from './representation.test-utils';

const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);
const mockUseOpenmrsInfinite = vi.mocked(useOpenmrsInfinite);

/** The representation in a request url. Searches return only uuid and display unless they ask for more. */
function representationOf(url: string) {
  return new URLSearchParams(url.split('?')[1]).get('v') ?? '';
}

describe('course requests', () => {
  it('asks for the fields the course catalog shows', () => {
    mockUseOpenmrsInfinite.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsInfinite>);
    renderHook(() => usePublishedCourses('forms'));

    expect(topLevelFields(representationOf(mockUseOpenmrsInfinite.mock.calls[0][0] as string))).toEqual(
      expect.arrayContaining(['uuid', 'name', 'description', 'estimatedMinutes', 'version', 'published']),
    );
  });

  it('asks for the course names analytics lists', () => {
    mockUseOpenmrsFetchAll.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsFetchAll>);
    renderHook(() => useAllCourses());

    expect(topLevelFields(representationOf(mockUseOpenmrsFetchAll.mock.calls[0][0] as string))).toEqual(
      expect.arrayContaining(['uuid', 'name']),
    );
  });
});
