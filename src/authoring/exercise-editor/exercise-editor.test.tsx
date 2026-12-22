import React from 'react';
import { MemoryRouter, useParams } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal, showSnackbar } from '@openmrs/esm-framework';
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

  it('asks for the English text of every fill-in-blank option and for options that differ', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Blanks' },
        exerciseType: 'FILL_IN_BLANK',
        content: { text: { en: 'A {1}' }, options: [{ en: 'concept' }, { fr: 'formulaire' }] },
        validation: { correctAnswers: { 1: 'concept' } },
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
    expect(screen.getByText('Enter the English text of every option, which students answer with.')).toBeInTheDocument();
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

  it('asks before changing the correct answer of an exercise that students have answered', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1' } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Statement' },
        exerciseType: 'TRUE_FALSE',
        content: { statement: { en: 'A concept has a name' } },
        validation: { correctAnswer: true },
        answered: true,
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    onClose();
    expect(props).toMatchObject({ title: 'Change the correct answer?' });
    await (props as { onConfirm: () => Promise<void> }).onConfirm();
    expect(saveExercise).toHaveBeenCalledWith(expect.objectContaining({ validation: { correctAnswer: false } }));
  });

  it('asks before changing what an answered concept creation exercise requires', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Weight concept' },
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Weight' } }, description: { en: 'Body weight' } } },
        answered: true,
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    await user.type(screen.getByRole('textbox', { name: 'Description' }), ' in kg');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    onClose();
    expect(props).toMatchObject({ title: 'Change the correct answer?' });
  });

  it('asks before saving an answered fill-in-blank exercise whose removed blank drops an answer', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Blanks' },
        exerciseType: 'FILL_IN_BLANK',
        content: { text: { en: 'A {1} and {2}' }, options: [{ en: 'concept' }, { en: 'form' }] },
        validation: { correctAnswers: { '1': 'concept', '2': 'form' } },
        answered: true,
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    const text = screen.getByDisplayValue('A {1} and {2}');
    await user.clear(text);
    await user.type(text, 'A {{1}');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    onClose();
    expect(props).toMatchObject({ title: 'Change the correct answer?' });
  });

  it('marks the empty items of an ordering exercise instead of sending them', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Visit steps' },
        exerciseType: 'ORDERING',
        content: {
          instructions: { en: 'Put the steps in order.' },
          items: [
            { id: '12', text: { en: 'Start a visit' } },
            { id: '34', text: { fr: 'Terminer la visite' } },
          ],
        },
        validation: { correctOrder: ['12', '34'] },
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
    expect(screen.getByText('Fix the marked fields, then save again.')).toBeInTheDocument();
    expect(screen.getAllByText('Enter the text in English')).toHaveLength(1);

    await user.type(screen.getAllByLabelText('Item {{number}}')[1], 'End the visit');
    expect(screen.queryByText('Fix the marked fields, then save again.')).not.toBeInTheDocument();
  });

  it('marks an optional text that was entered without English, and leaves the empty ones alone', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Statement' },
        exerciseType: 'TRUE_FALSE',
        content: { statement: { en: 'A concept has a name' } },
        validation: { correctAnswer: true },
        feedback: { correct: { fr: 'Bravo' } },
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
    expect(screen.getAllByText('Enter the text in English')).toHaveLength(1);
  });
});
