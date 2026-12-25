import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import { deleteCategory, saveCategory, useEditableCategories } from './authoring.resource';
import CourseCategoriesModal from './course-categories.modal';

vi.mock('./authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./authoring.resource')>()),
  deleteCategory: vi.fn(),
  saveCategory: vi.fn(),
  useEditableCategories: vi.fn(),
}));

describe('CourseCategoriesModal', () => {
  it('saves only what changed, and does not repeat what was saved after a failure', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    vi.mocked(useSession).mockReturnValue({ allowedLocales: ['en'] } as ReturnType<typeof useSession>);
    vi.mocked(useEditableCategories).mockReturnValue({
      categories: [
        { uuid: 'k1', names: { en: 'Pharmacy' } },
        { uuid: 'k2', names: { en: 'Laboratory' } },
      ],
    } as unknown as ReturnType<typeof useEditableCategories>);
    vi.mocked(deleteCategory).mockResolvedValue(undefined);
    vi.mocked(saveCategory).mockRejectedValueOnce(new Error('No connection'));
    render(<CourseCategoriesModal onChange={vi.fn()} close={close} />);

    await user.click(screen.getAllByRole('button', { name: 'Remove {{item}}' })[1]);
    await user.click(screen.getByRole('button', { name: /Add category/ }));
    await user.type(screen.getAllByRole('textbox')[1], 'Registration');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('The categories could not be saved')).toBeInTheDocument();

    vi.mocked(saveCategory).mockResolvedValue({ data: { uuid: 'k3' } } as never);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(vi.mocked(deleteCategory).mock.calls).toEqual([['k2']]);
    expect(saveCategory).toHaveBeenLastCalledWith({ uuid: undefined, names: { en: 'Registration' } });
    expect(saveCategory).toHaveBeenCalledTimes(2);
  });
});
