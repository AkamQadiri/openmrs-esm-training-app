import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showSnackbar } from '@openmrs/esm-framework';
import { assignCourse } from '../../resources/enrollment.resource';
import { useRoles, useUserSearch } from '../../resources/user.resource';
import AssignCourseModal from './assign-course.modal';

vi.mock('../../resources/enrollment.resource', () => ({ assignCourse: vi.fn() }));
vi.mock('../../resources/user.resource', () => ({
  useAllLocations: () => ({ locations: [{ uuid: 'pharmacy', display: 'Pharmacy' }] }),
  useRoles: vi.fn(),
  useUserSearch: vi.fn(),
}));

function mockLookups() {
  vi.mocked(useUserSearch).mockImplementation(
    (query) =>
      ({
        users: query ? [{ uuid: 'u1', display: 'nadia', person: { display: 'Nadia Rahman' } }] : [],
        isLoading: false,
      }) as ReturnType<typeof useUserSearch>,
  );
  vi.mocked(useRoles).mockReturnValue({
    roles: [
      { uuid: '4d8a8a2e-7b8e-4c42-9c4b-1f6e3f0b8a01', display: 'Training: Student' },
      { uuid: 'nurse', display: 'Nurse' },
    ],
    isLoading: false,
  } as ReturnType<typeof useRoles>);
  vi.mocked(assignCourse).mockResolvedValue({ data: { assigned: 1, alreadyAssigned: 0 } } as Awaited<
    ReturnType<typeof assignCourse>
  >);
}

describe('AssignCourseModal', () => {
  it('names the dialog by its title and moves the focus to its first control', () => {
    mockLookups();
    render(
      <div role="dialog">
        <AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />
      </div>,
    );

    expect(screen.getByRole('dialog', { name: 'Assign {{course}}' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Chosen users' })).toHaveFocus();
  });

  it('assigns the course to the chosen users', async () => {
    const user = userEvent.setup();
    mockLookups();
    const close = vi.fn();
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={close} />);
    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();

    await user.type(screen.getByRole('searchbox', { name: 'Find a user' }), 'nad');
    await user.click(await screen.findByRole('button', { name: '{{name}} ({{username}})' }));
    expect(screen.getByRole('group', { name: 'Chosen users' })).toHaveTextContent('{{name}} ({{username}})');
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(assignCourse).toHaveBeenCalledWith('c1', { users: ['u1'] }, null);
  });

  it('says when no user matches the search', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(useUserSearch).mockReturnValue({ users: [], isLoading: false } as ReturnType<typeof useUserSearch>);
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.type(screen.getByRole('searchbox'), 'zz');
    expect(await screen.findByText('No users match the search')).toBeInTheDocument();
  });

  it('says when the user search fails instead of finding no users', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(useUserSearch).mockReturnValue({
      users: [],
      isLoading: false,
      error: new Error('Forbidden'),
    } as ReturnType<typeof useUserSearch>);
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.type(screen.getByRole('searchbox'), 'zz');
    expect(await screen.findByText('The users could not be searched')).toBeInTheDocument();
    expect(screen.queryByText('No users match the search')).not.toBeInTheDocument();
  });

  it('assigns to no role when the roles could not be loaded', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(useRoles).mockReturnValue({
      roles: [],
      isLoading: false,
      error: new Error('Forbidden'),
    } as ReturnType<typeof useRoles>);
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.click(screen.getByLabelText('Everyone with a role'));

    expect(screen.getByText('The roles could not be loaded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  });

  it('assigns the course once to everyone with the chosen role', async () => {
    const user = userEvent.setup();
    mockLookups();
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.click(screen.getByLabelText('Everyone with a role'));
    await user.selectOptions(screen.getByRole('combobox', { name: /Role/ }), 'nurse');
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    await waitFor(() => expect(assignCourse).toHaveBeenCalledWith('c1', { role: 'nurse' }, null));
  });

  it('does not assign with a due date that has passed, which the server refuses', async () => {
    const user = userEvent.setup();
    mockLookups();
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);
    await user.click(screen.getByLabelText('Everyone with a role'));

    fireEvent.change(screen.getByLabelText('Due date (optional)'), { target: { value: '2020-01-01' } });

    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
  });

  it('warns and stays open when the role reaches nobody who can take courses', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(assignCourse).mockResolvedValue({ data: { assigned: 0, alreadyAssigned: 0 } } as Awaited<
      ReturnType<typeof assignCourse>
    >);
    const close = vi.fn();
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={close} />);

    await user.click(screen.getByLabelText('Everyone with a role'));
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    expect(await screen.findByText('Nobody was assigned')).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
  });

  it('says who already had the course assigned and kept their due date', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(assignCourse).mockResolvedValue({ data: { assigned: 3, alreadyAssigned: 27 } } as Awaited<
      ReturnType<typeof assignCourse>
    >);
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.click(screen.getByLabelText('Everyone with a role'));
    await user.selectOptions(screen.getByRole('combobox', { name: /Role/ }), 'nurse');
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    await waitFor(() =>
      expect(showSnackbar).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Course assigned to {{count}} students',
          subtitle: '{{count}} students already had it assigned and keep their due date.',
        }),
      ),
    );
  });

  it('says how many of the assigned students had already completed the course', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(assignCourse).mockResolvedValue({
      data: { assigned: 3, alreadyAssigned: 27, alreadyCompleted: 2 },
    } as Awaited<ReturnType<typeof assignCourse>>);
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.click(screen.getByLabelText('Everyone with a role'));
    await user.selectOptions(screen.getByRole('combobox', { name: /Role/ }), 'nurse');
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    await waitFor(() =>
      expect(showSnackbar).toHaveBeenCalledWith(
        expect.objectContaining({
          autoClose: false,
          subtitle:
            '{{count}} students already had it assigned and keep their due date. ' +
            '{{count}} students had already completed it and only take it again if you reset it.',
        }),
      ),
    );
  });

  it('stays open when everyone already had the course assigned', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(assignCourse).mockResolvedValue({ data: { assigned: 0, alreadyAssigned: 30 } } as Awaited<
      ReturnType<typeof assignCourse>
    >);
    const close = vi.fn();
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={close} />);

    await user.click(screen.getByLabelText('Everyone with a role'));
    await user.selectOptions(screen.getByRole('combobox', { name: /Role/ }), 'nurse');
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    expect(
      await screen.findByText('All {{count}} students already have this course assigned and keep their due date.'),
    ).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
  });

  it('takes the warning that nobody was assigned away once the chosen users change', async () => {
    const user = userEvent.setup();
    mockLookups();
    vi.mocked(assignCourse).mockResolvedValue({ data: { assigned: 0, alreadyAssigned: 1 } } as Awaited<
      ReturnType<typeof assignCourse>
    >);
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={vi.fn()} />);

    await user.type(screen.getByRole('searchbox', { name: 'Find a user' }), 'nad');
    await user.click(await screen.findByRole('button', { name: '{{name}} ({{username}})' }));
    await user.click(screen.getByRole('button', { name: 'Assign' }));
    expect(await screen.findByText('Nobody was assigned')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove {{item}}' }));

    expect(screen.queryByText('Nobody was assigned')).not.toBeInTheDocument();
  });

  it('assigns the course to everyone at a location', async () => {
    const user = userEvent.setup();
    mockLookups();
    const close = vi.fn();
    render(<AssignCourseModal courseUuid="c1" courseName="Forms" close={close} />);

    await user.click(screen.getByRole('radio', { name: 'Everyone at a location' }));
    expect(screen.getByRole('button', { name: 'Assign' })).toBeDisabled();
    await user.click(screen.getByRole('combobox', { name: 'Location' }));
    await user.click(screen.getByRole('option', { name: 'Pharmacy' }));
    await user.click(screen.getByRole('button', { name: 'Assign' }));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(assignCourse).toHaveBeenCalledWith('c1', { location: 'pharmacy' }, null);
  });
});
