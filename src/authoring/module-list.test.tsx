import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal } from '@openmrs/esm-framework';
import { type EditableModule, removeModule, updateModule } from './authoring.resource';
import ModuleList from './module-list.component';

vi.mock('./authoring.resource', () => ({ updateModule: vi.fn(), removeModule: vi.fn() }));

const lesson = (uuid: string, sortWeight: number): EditableModule => ({
  uuid,
  display: `Lesson ${uuid}`,
  moduleType: 'LESSON',
  sortWeight,
  required: true,
  lesson: { uuid: `lesson-${uuid}` },
});

describe('ModuleList', () => {
  it('gives every module its new position as its sort weight when one is moved', async () => {
    const user = userEvent.setup();
    vi.mocked(updateModule).mockResolvedValue(undefined);
    const onChange = vi.fn();
    render(
      <ModuleList courseUuid="c1" modules={[lesson('a', 5), lesson('b', 6), lesson('c', 7)]} onChange={onChange} />,
    );

    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} up' })[2]);

    expect(vi.mocked(updateModule).mock.calls).toEqual([
      ['c1', 'a', { sortWeight: 0 }],
      ['c1', 'c', { sortWeight: 1 }],
      ['c1', 'b', { sortWeight: 2 }],
    ]);
    expect(onChange).toHaveBeenCalled();
  });

  it('removes a module once the removal is confirmed', async () => {
    const user = userEvent.setup();
    vi.mocked(removeModule).mockResolvedValue(undefined);
    const onChange = vi.fn();
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0), lesson('b', 1)]} onChange={onChange} />);

    await user.click(screen.getAllByRole('button', { name: 'Remove {{item}}' })[1]);

    expect(showModal).toHaveBeenCalledWith(
      'training-confirm-modal',
      expect.objectContaining({ title: 'Remove {{item}} from the course?' }),
      expect.any(Function),
    );
    expect(removeModule).not.toHaveBeenCalled();

    const [, { onConfirm }, onClose] = vi.mocked(showModal).mock.lastCall as [
      string,
      { onConfirm: () => void },
      () => void,
    ];
    onClose();
    onConfirm();

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(removeModule).toHaveBeenCalledWith('c1', 'b');
  });

  it('opens one confirmation at a time', async () => {
    const user = userEvent.setup();
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} onChange={vi.fn()} />);
    const removeButton = screen.getByRole('button', { name: 'Remove {{item}}' });

    await user.click(removeButton);
    await user.click(removeButton);
    expect(showModal).toHaveBeenCalledTimes(1);

    const onClose = vi.mocked(showModal).mock.calls[0][2];
    onClose();
    await user.click(removeButton);
    expect(showModal).toHaveBeenCalledTimes(2);
    vi.mocked(showModal).mock.lastCall[2]();
  });
});
