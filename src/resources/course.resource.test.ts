import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { openmrsFetch, useOpenmrsFetchAll, useOpenmrsInfinite } from '@openmrs/esm-framework';
import { restoreCourse, useAllCourses, useCourses } from './course.resource';
import { requestedFields } from './representation.test-utils';

const mockUseOpenmrsFetchAll = vi.mocked(useOpenmrsFetchAll);
const mockUseOpenmrsInfinite = vi.mocked(useOpenmrsInfinite);

describe('course requests', () => {
  it('asks for the fields the course catalog shows', () => {
    mockUseOpenmrsInfinite.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsInfinite>);
    renderHook(() => useCourses('forms', { publishedOnly: true, includeRetired: false, sort: 'oldest' }));

    expect(requestedFields(mockUseOpenmrsInfinite.mock.calls[0][0] as string)).toEqual(
      expect.arrayContaining(['uuid', 'name', 'description', 'estimatedMinutes', 'published']),
    );
  });

  it('asks for the course names analytics lists', () => {
    mockUseOpenmrsFetchAll.mockReturnValue({ data: [], isLoading: false } as ReturnType<typeof useOpenmrsFetchAll>);
    renderHook(() => useAllCourses());

    expect(requestedFields(mockUseOpenmrsFetchAll.mock.calls[0][0] as string)).toEqual(
      expect.arrayContaining(['uuid', 'name']),
    );
  });

  it('restores a course with the request the server takes for a restore', () => {
    restoreCourse('course-uuid');

    expect(openmrsFetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/training\/course\/course-uuid$/),
      expect.objectContaining({ method: 'POST', body: { deleted: 'false' } }),
    );
  });
});
