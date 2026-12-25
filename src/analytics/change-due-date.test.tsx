import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { changeDueDate } from '../resources/enrollment.resource';
import ChangeDueDateModal from './change-due-date.modal';

vi.mock('../resources/enrollment.resource', () => ({ changeDueDate: vi.fn() }));

describe('ChangeDueDateModal', () => {
  it('stays open after some due dates failed to change, and tries only those again', async () => {
    const user = userEvent.setup();
    const close = vi.fn();
    const onChange = vi.fn();
    vi.mocked(changeDueDate).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('No connection'));
    render(<ChangeDueDateModal enrollmentUuids={['e1', 'e2']} onChange={onChange} close={close} />);

    fireEvent.change(screen.getByLabelText('Due date (optional)'), { target: { value: '2099-01-31' } });
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('The due date of {{count}} assigned courses could not be changed')).toBeVisible();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();

    vi.mocked(changeDueDate).mockClear().mockResolvedValue(undefined);
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(vi.mocked(changeDueDate).mock.calls).toEqual([['e2', '2099-01-31']]);
  });
});
