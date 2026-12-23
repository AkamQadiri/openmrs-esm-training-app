import React, { useState } from 'react';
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

  it('gives the focus back to the moved module once the modules are loaded again, at the end to its other button', async () => {
    const user = userEvent.setup();
    vi.mocked(updateModule).mockResolvedValue(undefined);
    function Host() {
      const [modules, setModules] = useState([lesson('a', 0), lesson('b', 1), lesson('c', 2)]);
      return (
        <ModuleList
          courseUuid="c1"
          modules={modules}
          onChange={async () => setModules([modules[0], modules[2], modules[1]])}
        />
      );
    }
    render(<Host />);

    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} down' })[1]);

    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Move {{item}} up' })[2]).toHaveFocus());
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Lesson a',
      'Lesson c',
      'Lesson b',
    ]);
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

  it('asks before changing Required in an unpublished course when the number of students is unknown', async () => {
    const user = userEvent.setup();
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} onChange={vi.fn()} />);

    await user.click(screen.getByRole('checkbox', { name: 'Required: {{item}}' }));

    expect(showModal).toHaveBeenCalledWith('training-confirm-modal', expect.anything(), expect.any(Function));
    vi.mocked(showModal).mock.lastCall[2]();
    expect(updateModule).not.toHaveBeenCalled();
  });

  it('asks before changing Required in a course, saying how many students it affects', async () => {
    const user = userEvent.setup();
    vi.mocked(updateModule).mockResolvedValue(undefined);
    const onChange = vi.fn();
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} enrollmentCount={12} onChange={onChange} />);

    await user.click(screen.getByRole('checkbox', { name: 'Required: {{item}}' }));

    expect(updateModule).not.toHaveBeenCalled();
    const [name, props, onClose] = vi.mocked(showModal).mock.lastCall as [
      string,
      { title: string; explanation: string; onConfirm: () => void },
      () => void,
    ];
    expect(name).toBe('training-confirm-modal');
    expect(props.title).toBe('Make {{item}} optional?');
    expect(props.explanation).toBe(
      "{{count}} students are enrolled. For those who haven't finished the course, this changes what they must do to complete it, and so their progress. Students who already completed it keep their result and certificate.",
    );
    onClose();
    props.onConfirm();

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(updateModule).toHaveBeenCalledWith('c1', 'a', { required: false });
  });

  it('gives the focus back to the Required box once the change is saved', async () => {
    const user = userEvent.setup();
    vi.mocked(updateModule).mockResolvedValue(undefined);
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} enrollmentCount={12} onChange={vi.fn()} />);
    const checkbox = screen.getByRole('checkbox', { name: 'Required: {{item}}' });

    await user.click(checkbox);
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall as [string, { onConfirm: () => void }, () => void];
    // The dialog has the focus when it confirms, and in a browser the box is disabled by the time the dialog closes and
    // would give it back.
    checkbox.blur();
    props.onConfirm();

    await waitFor(() => expect(checkbox).toHaveFocus());
    onClose();
  });

  it('asks before changing Required in a course when the number of students is unknown', async () => {
    const user = userEvent.setup();
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} onChange={vi.fn()} />);

    await user.click(screen.getByRole('checkbox', { name: 'Required: {{item}}' }));

    const [, props, onClose] = vi.mocked(showModal).mock.lastCall as [string, { explanation: string }, () => void];
    expect(props.explanation).toBe(
      "For enrolled students who haven't finished the course, this changes what they must do to complete it, and so their progress. Students who already completed it keep their result and certificate.",
    );
    onClose();
    expect(updateModule).not.toHaveBeenCalled();
  });

  it('asks before changing Required in an unpublished course that students are still enrolled in', async () => {
    const user = userEvent.setup();
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} enrollmentCount={3} onChange={vi.fn()} />);

    await user.click(screen.getByRole('checkbox', { name: 'Required: {{item}}' }));

    expect(showModal).toHaveBeenCalledWith('training-confirm-modal', expect.anything(), expect.any(Function));
    vi.mocked(showModal).mock.lastCall[2]();
    expect(updateModule).not.toHaveBeenCalled();
  });

  it('saves a change to Required at once in a course nobody is enrolled in', async () => {
    const user = userEvent.setup();
    vi.mocked(updateModule).mockResolvedValue(undefined);
    render(<ModuleList courseUuid="c1" modules={[lesson('a', 0)]} enrollmentCount={0} onChange={vi.fn()} />);

    await user.click(screen.getByRole('checkbox', { name: 'Required: {{item}}' }));

    expect(showModal).not.toHaveBeenCalled();
    expect(updateModule).toHaveBeenCalledWith('c1', 'a', { required: false });
  });
});
