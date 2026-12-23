import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { navigate, userHasAccess, useSession } from '@openmrs/esm-framework';
import { PRIVILEGE_MANAGE_COURSES, PRIVILEGE_TAKE_COURSES, PRIVILEGE_VIEW_ANALYTICS } from './constants/privileges';
import Root from './root.component';

vi.mock('./analytics/analytics-dashboard.component', () => ({ default: () => <p>Analytics page</p> }));
vi.mock('./authoring/course-editor.component', () => ({ default: () => <p>Course editor page</p> }));
vi.mock('./authoring/exercise-editor/exercise-editor.component', () => ({
  default: () => <p>Exercise editor page</p>,
}));
vi.mock('./authoring/lesson-editor/lesson-editor.component', () => ({ default: () => <p>Lesson editor page</p> }));
vi.mock('./courses/course-catalog/course-catalog.component', () => ({ default: () => <p>Course catalog page</p> }));
vi.mock('./courses/course-content/course-certificate.component', () => ({
  default: () => <p>Course certificate page</p>,
}));
vi.mock('./courses/course-content/course-content.component', () => ({ default: () => <p>Course content page</p> }));
vi.mock('./courses/course-content/course-completion.component', () => ({
  default: () => <p>Course completion page</p>,
}));
vi.mock('./courses/course-overview/course-overview.component', () => ({
  default: () => <h1>Course overview page</h1>,
}));
vi.mock('./dashboard/dashboard.component', () => ({ default: () => <p>Dashboard page</p> }));
vi.mock('./management/bulk-student-creation.component', () => ({ default: () => <p>Bulk creation page</p> }));
vi.mock('./management/student-metadata.component', () => ({ default: () => <p>Student metadata page</p> }));

/** Signs in a user with the privileges and opens the address under the training app. */
function showPage(path: string, privileges: Array<string>) {
  vi.mocked(useSession).mockReturnValue({ user: { uuid: 'user-uuid' } } as ReturnType<typeof useSession>);
  vi.mocked(userHasAccess).mockImplementation((privilege) => privileges.includes(privilege as string));
  window.history.pushState({}, '', `${window.spaBase}/training${path}`);
  render(<Root />);
}

describe('Root', () => {
  it.each([
    ['a student', [PRIVILEGE_TAKE_COURSES], 'Dashboard page', '/dashboard'],
    ['an analyst', [PRIVILEGE_VIEW_ANALYTICS], 'Analytics page', '/analytics'],
    ['a course manager', [PRIVILEGE_MANAGE_COURSES], 'Bulk creation page', '/bulk-create-students'],
  ])('starts %s at the first page they may use', (_, privileges, page, path) => {
    showPage('', privileges);

    expect(screen.getByText(page)).toBeInTheDocument();
    expect(window.location.pathname).toBe(`${window.spaBase}/training${path}`);
  });

  it('sends an unknown address to the start page', () => {
    showPage('/nowhere', [PRIVILEGE_TAKE_COURSES]);

    expect(screen.getByText('Dashboard page')).toBeInTheDocument();
  });

  it.each(['/analytics', '/bulk-create-students', '/student-metadata', '/courses/course-uuid/edit'])(
    'sends a student who opens %s, which needs another privilege, to the start page',
    (path) => {
      showPage(path, [PRIVILEGE_TAKE_COURSES]);

      expect(screen.getByText('Dashboard page')).toBeInTheDocument();
    },
  );

  it('opens the course editor for a course manager', () => {
    showPage('/courses/course-uuid/edit', [PRIVILEGE_MANAGE_COURSES]);

    expect(screen.getByText('Course editor page')).toBeInTheDocument();
  });

  it("moves the focus to the heading of the page that opens, as a new page's would be read", () => {
    showPage('/courses/course-uuid', [PRIVILEGE_TAKE_COURSES]);

    expect(screen.getByRole('heading', { name: 'Course overview page' })).toHaveFocus();
  });

  it('sends a user without access to the training app to the home page', () => {
    showPage('', []);

    expect(navigate).toHaveBeenCalledWith({ to: `${window.spaBase}/home` });
  });
});
