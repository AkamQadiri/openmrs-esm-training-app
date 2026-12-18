import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll, useOpenmrsInfinite } from '@openmrs/esm-framework';
import { useAllCourses, useCourses } from './course.resource';
import { requestedFields } from './representation.test-utils';

const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);
const mockUseOpenmrsInfinite = vi.mocked(useOpenmrsInfinite);

describe('course requests', () => {
  it('asks for the fields the course catalog shows', () => {
    mockUseOpenmrsInfinite.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsInfinite>);
    renderHook(() => useCourses('forms', true));

    expect(requestedFields(mockUseOpenmrsInfinite.mock.calls[0][0] as string)).toEqual(
      expect.arrayContaining(['uuid', 'name', 'description', 'estimatedMinutes', 'version', 'published']),
    );
  });

  it('asks for the course names analytics lists', () => {
    mockUseOpenmrsFetchAll.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsFetchAll>);
    renderHook(() => useAllCourses());

    expect(requestedFields(mockUseOpenmrsFetchAll.mock.calls[0][0] as string)).toEqual(
      expect.arrayContaining(['uuid', 'name']),
    );
  });
});
