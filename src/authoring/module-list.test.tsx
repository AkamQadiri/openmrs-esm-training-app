import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { type EditableModule, updateModule } from './authoring.resource';
import ModuleList from './module-list.component';

vi.mock('./authoring.resource', () => ({ updateModule: vi.fn(), removeModule: vi.fn() }));

const lesson = (uuid: string, sortWeight: number): EditableModule => ({
  uuid,
  moduleType: 'LESSON',
  sortWeight,
  required: true,
  lesson: { uuid: `lesson-${uuid}`, name: `Lesson ${uuid}` },
});

describe('ModuleList', () => {
  it('gives every module its new position as its sort weight when one is moved', async () => {
    vi.mocked(updateModule).mockResolvedValue(undefined);
    const onChange = vi.fn();
    render(
      <ModuleList courseUuid="c1" modules={[lesson('a', 5), lesson('b', 6), lesson('c', 7)]} onChange={onChange} />,
    );

    await userEvent.click(screen.getAllByRole('button', { name: 'Move {{item}} up' })[2]);

    expect(vi.mocked(updateModule).mock.calls).toEqual([
      ['c1', 'a', { sortWeight: 0 }],
      ['c1', 'c', { sortWeight: 1 }],
      ['c1', 'b', { sortWeight: 2 }],
    ]);
    expect(onChange).toHaveBeenCalled();
  });
});
