import React from 'react';
import { MemoryRouter, useParams } from 'react-router-dom';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { showModal, showSnackbar, useOpenmrsFetchAll } from '@openmrs/esm-framework';
import { type ConfirmModalProps } from '../../components/confirm.modal';
import { regradeExercise, saveExercise, useEditableCourse, useEditableExercise } from '../authoring.resource';
import ExerciseEditor from './exercise-editor.component';

vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useParams: vi.fn(),
}));

vi.mock('../authoring.resource', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../authoring.resource')>()),
  regradeExercise: vi.fn(),
  saveExercise: vi.fn(),
  useEditableCourse: vi.fn(),
  useEditableExercise: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(useOpenmrsFetchAll).mockReturnValue({ data: undefined } as never);
});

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

  it('asks before another type drops what was entered', async () => {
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

    await user.type(screen.getByRole('textbox', { name: 'Question' }), 'Which one?');
    await user.selectOptions(type, 'TRUE_FALSE');

    expect(type).toHaveValue('MULTIPLE_CHOICE');
    expect(screen.getByRole('textbox', { name: 'Question' })).toHaveValue('Which one?');

    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    act(() => (props as unknown as ConfirmModalProps).onConfirm());
    onClose();

    expect(type).toHaveValue('TRUE_FALSE');
  });

  it('warns about a class the server does not have, and asks for the source and code of a mapping', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenmrsFetchAll).mockReturnValue({ data: [{ name: 'Finding' }] } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Pain' },
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { class: 'Findings' } },
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    expect(screen.getByText(/This server has nothing with this name/)).toBeInTheDocument();
    await user.type(screen.getByRole('combobox', { name: 'Class' }), '{Backspace}');
    expect(screen.queryByText(/This server has nothing with this name/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add mapping/ }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    expect(screen.getByText('Enter the source')).toBeInTheDocument();
    expect(screen.getByText('Enter the code')).toBeInTheDocument();
  });

  it('saves a new multiple choice exercise only once the author chooses the correct option', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1' } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'new' });
    vi.mocked(useEditableExercise).mockReturnValue({ exercise: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    const correctAnswers = screen.getAllByRole('radio', { name: 'The correct answer: {{item}}' });
    correctAnswers.forEach((radio) => expect(radio).not.toBeChecked());
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    expect(screen.getByText('Choose the correct option.')).toBeInTheDocument();

    await user.click(correctAnswers[1]);

    expect(screen.queryByText('Choose the correct option.')).not.toBeInTheDocument();
  });

  it('saves a new true or false exercise only once the author chooses the right answer', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'new' });
    vi.mocked(useEditableExercise).mockReturnValue({ exercise: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    await user.selectOptions(screen.getByRole('combobox', { name: 'Exercise type' }), 'TRUE_FALSE');
    expect(screen.getByRole('radio', { name: 'True' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'False' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).not.toHaveBeenCalled();
    expect(screen.getByText('Choose whether the statement is true or false.')).toBeInTheDocument();
  });

  it('saves an image with the question only once it says what it shows', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1' } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Statement' },
        exerciseType: 'TRUE_FALSE',
        content: { statement: { en: 'The chart shows a fever' } },
        validation: { correctAnswer: true },
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    await user.type(screen.getByRole('textbox', { name: /Or link to a file/ }), 'https://example.org/chart.png');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(saveExercise).not.toHaveBeenCalled();

    await user.type(screen.getAllByRole('textbox', { name: /Text for screen readers/ })[0], 'A temperature chart');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(saveExercise).toHaveBeenCalledWith(
        expect.objectContaining({
          content: {
            statement: { en: 'The chart shows a fever' },
            image: { url: 'https://example.org/chart.png', alt: { en: 'A temperature chart' } },
          },
        }),
        expect.anything(),
      ),
    );
  });

  it('keeps the type of a saved exercise, and says why', async () => {
    const user = userEvent.setup();
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Statement' },
        exerciseType: 'TRUE_FALSE',
        content: { statement: { en: 'A concept has a name' } },
        validation: { correctAnswer: true },
      },
      mutate: vi.fn(),
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    const type = screen.getByRole('combobox', { name: 'Exercise type' });
    await user.selectOptions(type, 'MATCHING');

    expect(type).toHaveValue('TRUE_FALSE');
    expect(type).toHaveAccessibleDescription('The type of a saved exercise cannot change.');
    expect(screen.getByRole('radio', { name: 'False' })).toBeInTheDocument();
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
    expect(saveExercise).toHaveBeenCalledWith(
      expect.objectContaining({ validation: { correctAnswer: false } }),
      expect.objectContaining({ validation: { correctAnswer: true } }),
    );
  });

  it('saves over newer changes with only what the author changed, which leaves the correct answer alone', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise)
      .mockRejectedValueOnce({ response: { status: 409 } })
      .mockResolvedValue({ data: { uuid: 'e1', version: 5, answered: true } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        version: 3,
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

    await user.type(screen.getByLabelText('Name'), ' 2');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    onClose();
    expect(props).toMatchObject({ title: 'Save over newer changes?' });
    await act(async () => (props as { onConfirm: () => void }).onConfirm());

    const [draft, saved] = vi.mocked(saveExercise).mock.lastCall;
    expect(draft).toEqual({ ...saved, version: undefined, names: { en: 'Statement 2' } });
    expect(showSnackbar).toHaveBeenLastCalledWith(expect.objectContaining({ actionButtonLabel: 'Regrade answers' }));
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

  it('saves new instructions of an answered concept creation exercise without asking about the answer', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1' } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Weight concept' },
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { name: { primary: { en: 'Weight' } } } },
        // The server gives an exercise without an answer key a null one.
        validation: null,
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

    await user.type(screen.getByRole('textbox', { name: 'Instructions' }), 'Create it');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).toHaveBeenCalled();
  });

  it('does not ask about the answer when a requirement was removed and entered again', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1', version: 1, answered: true } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        version: 0,
        names: { en: 'Weight concept' },
        exerciseType: 'CONCEPT_CREATION',
        content: { requirements: { class: 'Test', name: { primary: { en: 'Weight' } } } },
        validation: null,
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

    await user.clear(screen.getByLabelText('Class'));
    await user.type(screen.getByLabelText('Class'), 'Test');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(saveExercise).toHaveBeenCalled();
    expect(showSnackbar).toHaveBeenLastCalledWith(
      expect.not.objectContaining({ actionButtonLabel: 'Regrade answers' }),
    );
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

  it('regrades the answers of a saved exercise once confirmed, and says when they were last regraded', async () => {
    const user = userEvent.setup();
    const mutateExercise = vi.fn();
    vi.mocked(regradeExercise).mockResolvedValue({ data: { regraded: 12, changed: 3 } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        names: { en: 'Statement' },
        exerciseType: 'TRUE_FALSE',
        content: { statement: { en: 'A concept has a name' } },
        validation: { correctAnswer: true },
        answered: true,
        regradedBy: { display: 'Grace Hopper' },
        dateRegraded: '2026-12-01T10:00:00.000+0000',
      },
      mutate: mutateExercise,
    } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    expect(screen.getByText('Last regraded by {{user}} on {{date}}')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Regrade answers' }));

    expect(regradeExercise).not.toHaveBeenCalled();
    const [, props, onClose] = vi.mocked(showModal).mock.lastCall;
    onClose();
    expect(props).toMatchObject({ title: 'Regrade answers?' });
    await (props as { onConfirm: () => Promise<void> }).onConfirm();
    expect(regradeExercise).toHaveBeenCalledWith('e1');
    expect(showSnackbar).toHaveBeenCalledWith(expect.objectContaining({ kind: 'success' }));
    expect(mutateExercise).toHaveBeenCalled();
  });

  it('offers no regrade for an exercise that is not saved yet', () => {
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'new' });
    vi.mocked(useEditableExercise).mockReturnValue({ exercise: undefined, mutate: vi.fn() } as never);
    vi.mocked(useEditableCourse).mockReturnValue({ course: { modules: [] }, mutate: vi.fn() } as never);
    render(
      <MemoryRouter>
        <ExerciseEditor />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('button', { name: 'Regrade answers' })).not.toBeInTheDocument();
  });

  it('offers no regrade while the form has unsaved changes, which the regrade would not use', async () => {
    const user = userEvent.setup();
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

    expect(screen.getByRole('button', { name: 'Regrade answers' })).toBeEnabled();
    await user.click(screen.getByRole('radio', { name: 'False' }));

    const regrade = screen.getByRole('button', { name: 'Regrade answers' });
    expect(regrade).toBeDisabled();
    expect(regrade).toHaveAccessibleDescription('Save your changes to regrade the answers against them.');
  });

  it('offers to regrade answers that students gave while the editor was open', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1', version: 1, answered: true } } as never);
    vi.mocked(useParams).mockReturnValue({ courseUuid: 'c1', exerciseUuid: 'e1' });
    vi.mocked(useEditableExercise).mockReturnValue({
      exercise: {
        uuid: 'e1',
        version: 0,
        names: { en: 'Statement' },
        exerciseType: 'TRUE_FALSE',
        content: { statement: { en: 'A concept has a name' } },
        validation: { correctAnswer: true },
        answered: false,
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

    expect(showSnackbar).toHaveBeenLastCalledWith(expect.objectContaining({ actionButtonLabel: 'Regrade answers' }));
  });

  it('offers to regrade the answers from the snackbar of a save that changed the correct answer', async () => {
    const user = userEvent.setup();
    vi.mocked(saveExercise).mockResolvedValue({ data: { uuid: 'e1', answered: true } } as never);
    vi.mocked(regradeExercise).mockResolvedValue({ data: { regraded: 3, changed: 1 } } as never);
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
    const [, saveConfirm, closeSaveConfirm] = vi.mocked(showModal).mock.lastCall;
    closeSaveConfirm();
    await (saveConfirm as { onConfirm: () => Promise<void> }).onConfirm();

    const saved = vi.mocked(showSnackbar).mock.lastCall[0];
    expect(saved).toMatchObject({ title: 'Exercise saved', actionButtonLabel: 'Regrade answers' });
    saved.onActionButtonClick();
    expect(regradeExercise).not.toHaveBeenCalled();
    const [, regradeConfirm, closeRegradeConfirm] = vi.mocked(showModal).mock.lastCall;
    closeRegradeConfirm();
    expect(regradeConfirm).toMatchObject({ title: 'Regrade answers?' });
    await (regradeConfirm as { onConfirm: () => Promise<void> }).onConfirm();
    expect(regradeExercise).toHaveBeenCalledWith('e1');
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
