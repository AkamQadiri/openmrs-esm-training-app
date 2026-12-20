import React from 'react';
import { MemoryRouter, useParams } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showSnackbar } from '@openmrs/esm-framework';
import { saveExercise, useEditableCourse, useEditableExercise } from '../authoring.resource';
import ExerciseEditor from './exercise-editor.component';

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: vi.fn(),
}));

vi.mock('../authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../authoring.resource')>()),
  saveExercise: vi.fn(),
  useEditableCourse: vi.fn(),
  useEditableExercise: vi.fn(),
}));

describe('ExerciseEditor', () => {
  it('shows why an exercise cannot be saved in the form until it is fixed', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Blanks' },
        exerciseType: 'FILL_IN_BLANK',
        content: { text: { en: 'A {1}' }, options: [{ en: 'concept' }] },
        validation: { correctAnswers: {} },
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    expect(showSnackbar).not.toHaveBeenCalled();
    expect(screen.getByText('Choose the correct answer for every blank.')).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Correct answer for {{blank}}' }), 'concept');

    expect(screen.queryByText('Choose the correct answer for every blank.')).not.toBeInTheDocument();
  });

  it('does not say why the exercise of another type cannot be saved before it is saved', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'new' });
    vi.mocked(useEditableExercise).mockReturnValue({ exercise: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    const type = screen.getByRole('combobox', { name: 'Exercise type' });
    await user.selectOptions(type, 'FORM_CREATION');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('The exercise could not be saved')).toBeInTheDocument();
    await user.selectOptions(type, 'MULTIPLE_CHOICE');
    await user.selectOptions(type, 'FORM_CREATION');

    expect(screen.queryByText('The exercise could not be saved')).not.toBeInTheDocument();
  });
});
