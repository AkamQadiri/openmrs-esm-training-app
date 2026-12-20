import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useDebounce, useLayoutType, useOnVisible, userHasAccess } from '@openmrs/esm-framework';
import { useCourses } from '../../resources/course.resource';
import { useEnrollments } from '../../resources/enrollment.resource';
import { type Course, type CourseEnrollment } from '../../types';
import CourseCatalog from './course-catalog.component';

vi.mock('../../resources/course.resource', () => ({ useCourses: vi.fn() }));
vi.mock('../../resources/enrollment.resource', () => ({ useEnrollments: vi.fn() }));

const courses = [
  { uuid: 'c1', name: 'Finished course', published: true },
  { uuid: 'c2', name: 'Started course', published: true },
  { uuid: 'c3', name: 'New course', published: false },
] as Array<Course>;
const enrollments = [
  { uuid: 'n1', course: { uuid: 'c1' }, progressPercentage: 100, dateCompleted: '2026-12-01T10:00:00.000+0000' },
  { uuid: 'n2', course: { uuid: 'c2' }, progressPercentage: 0 },
] as Array<CourseEnrollment>;

function showCatalog(hasMore = false, shownEnrollments = enrollments) {
  vi.mocked(useDebounce).mockImplementation((value) => value);
  vi.mocked(useOnVisible).mockReturnValue({ current: null });
  vi.mocked(useCourses).mockReturnValue({ courses, isLoading: false, hasMore } as ReturnType<typeof useCourses>);
  vi.mocked(useEnrollments).mockReturnValue({ enrollments: shownEnrollments, isLoading: false } as ReturnType<
    typeof useEnrollments
  >);
  render(<CourseCatalog />);
}

const shownCourseNames = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

describe('CourseCatalog', () => {
  it('filters the courses by the student progress, counting an enrolled course at 0% as in progress', async () => {
    const user = userEvent.setup();
    showCatalog();
    expect(shownCourseNames()).toEqual(['Finished course', 'Started course', 'New course']);

    await user.click(screen.getByRole('tab', { name: 'In progress' }));
    expect(shownCourseNames()).toEqual(['Started course']);
    expect(screen.getByRole('status')).not.toBeEmptyDOMElement();

    await user.click(screen.getByRole('tab', { name: 'Completed' }));
    expect(shownCourseNames()).toEqual(['Finished course']);

    await user.click(screen.getByRole('tab', { name: 'Not started' }));
    expect(shownCourseNames()).toEqual(['New course']);
  });

  it('offers the progress filter as a dropdown on a phone', async () => {
    const user = userEvent.setup();
    vi.mocked(useLayoutType).mockReturnValue('phone');
    showCatalog();
    expect(screen.queryByRole('tab', { name: 'In progress' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('combobox', { name: /Progress/ }));
    await user.click(screen.getByRole('option', { name: 'In progress' }));

    expect(shownCourseNames()).toEqual(['Started course']);
  });

  it('keeps loading courses while a filter matches none of those loaded so far', async () => {
    const user = userEvent.setup();
    // The student finished every course loaded so far; the one in progress may be on a later page.
    showCatalog(
      true,
      courses.map(
        (course) =>
          ({
            uuid: `n-${course.uuid}`,
            course,
            progressPercentage: 100,
            dateCompleted: '2026-12-01T10:00:00.000+0000',
          }) as CourseEnrollment,
      ),
    );

    await user.click(screen.getByRole('tab', { name: 'In progress' }));

    expect(screen.queryByText('No courses found')).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('lets managers show only the published or only the unpublished courses', async () => {
    const user = userEvent.setup();
    vi.mocked(userHasAccess).mockReturnValue(true);
    showCatalog();
    const statusFilter = screen.getByRole('tablist', { name: 'Filter courses by status' });

    await user.click(within(statusFilter).getByRole('tab', { name: 'Unpublished' }));
    expect(shownCourseNames()).toEqual(['New course']);

    await user.click(within(statusFilter).getByRole('tab', { name: 'Published' }));
    expect(shownCourseNames()).toEqual(['Finished course', 'Started course']);
  });

  it('asks for the retired courses only when the manager shows them, apart from the others', async () => {
    const user = userEvent.setup();
    vi.mocked(userHasAccess).mockReturnValue(true);
    showCatalog();
    expect(useCourses).toHaveBeenLastCalledWith('', { publishedOnly: false, includeRetired: false, sort: 'name' });

    await user.click(screen.getByRole('tab', { name: 'Retired' }));
    expect(useCourses).toHaveBeenLastCalledWith('', { publishedOnly: false, includeRetired: true, sort: 'name' });
  });

  it('sorts the courses on the server in the order the student picks', async () => {
    const user = userEvent.setup();
    showCatalog();

    await user.click(screen.getByRole('combobox', { name: /Sort by/ }));
    await user.click(screen.getByRole('option', { name: 'Newest first' }));

    expect(useCourses).toHaveBeenLastCalledWith('', { publishedOnly: true, includeRetired: false, sort: 'newest' });
  });
});
