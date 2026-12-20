import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { addModule, useReusableItemSearch } from './authoring.resource';
import AddExistingModuleModal from './add-existing-module.modal';

vi.mock('./authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./authoring.resource')>()),
  addModule: vi.fn(),
  useReusableItemSearch: vi.fn(),
}));

describe('AddExistingModuleModal', () => {
  it('adds a lesson of another course at the end, and marks what the course already uses', async () => {
    const user = userEvent.setup();
    vi.mocked(addModule).mockResolvedValue({} as never);
    vi.mocked(useReusableItemSearch).mockReturnValue({
      items: [
        { uuid: 'l1', display: 'Why it matters', moduleType: 'LESSON' },
        { uuid: 'l2', display: 'Patient identifiers', moduleType: 'LESSON' },
      ],
      isLoading: false,
      error: undefined,
    });
    const onAdded = vi.fn();
    const close = vi.fn();
    render(
      <AddExistingModuleModal
        courseUuid="c1"
        modules={[
          {
            uuid: 'm1',
            display: 'Why it matters',
            moduleType: 'LESSON',
            sortWeight: 3,
            required: true,
            lesson: { uuid: 'l1' },
          },
        ]}
        onAdded={onAdded}
        close={close}
      />,
    );

    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByText('In this course')).toBeInTheDocument();
    await user.click(within(items[1]).getByRole('button', { name: 'Add {{item}}' }));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(addModule).toHaveBeenCalledWith('c1', { moduleType: 'LESSON', lesson: 'l2', sortWeight: 4, required: true });
    expect(onAdded).toHaveBeenCalled();
  });
});
