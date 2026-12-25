import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { getLocale, useDebounce, useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import {
  type FillInBlankContent,
  type FormCreationContent,
  type MatchingContent,
  type MultipleChoiceContent,
  type OrderingContent,
} from '../../types';
import { ContentLanguageProvider } from '../../utils/content-language';
import { type EditableExercise } from '../authoring.resource';
import DecimalInput from './decimal-input.component';
import { createExerciseContent, type ExerciseTypeFormProps, hasEnglishTexts } from './exercise-content';
import ConceptPicker from './concept-picker.component';
import ConceptReferenceInput from './concept-reference-input.component';
import FillInBlankForm, {
  getRepeatedOptions,
  getTranslationsWithOtherBlanks,
  hasAnswerForEveryBlank,
  withAnswersForBlanks,
} from './fill-in-blank-form.component';
import FormCreationForm, { hasRequiredFormDetails } from './form-creation-form.component';
import MatchingForm, { hasMatchForEveryLeftItem } from './matching-form.component';
import MultipleChoiceForm from './multiple-choice-form.component';
import { withItemsInAnswerOrder } from './ordering-form.component';

/** The test translations leave placeholders as they are, so the buttons that remove items are told apart by order. */
const removeButtons = () => screen.getAllByRole('button', { name: 'Remove {{item}}' });

/** Renders a form with its own state, in English as the editor page would, and returns what the form last reported. */
function showForm<C, V>(Form: React.FC<ExerciseTypeFormProps<C, V>>, content: C, validation: V) {
  const latest = { content, validation };
  const Host = () => {
    const [state, setState] = useState(latest);
    return (
      <Form
        id="exercise"
        content={state.content}
        validation={state.validation}
        onChange={(changedContent, changedValidation) => {
          Object.assign(latest, { content: changedContent, validation: changedValidation });
          setState({ content: changedContent, validation: changedValidation });
        }}
      />
    );
  };
  render(
    <ContentLanguageProvider value="en">
      <Host />
    </ContentLanguageProvider>,
  );
  return latest;
}

describe('exercise forms', () => {
  it('keeps the answer of a blank on its option when the option is renamed, and saves only answers of blanks in the text', async () => {
    const user = userEvent.setup();
    const content: FillInBlankContent = {
      text: { en: 'A {1} and a {2}' },
      options: [{ en: 'concept' }, { en: 'form' }],
    };
    const latest = showForm(FillInBlankForm, content, { correctAnswers: { '1': 'concept', '2': 'form' } });

    await user.type(screen.getAllByLabelText('Option {{number}}')[0], 's');
    expect(latest.validation.correctAnswers).toEqual({ '1': 'concepts', '2': 'form' });

    await user.clear(screen.getByLabelText('Text with blanks'));
    await user.type(screen.getByLabelText('Text with blanks'), 'Only {{1}');
    expect(latest.validation.correctAnswers).toEqual({ '1': 'concepts', '2': 'form' });
    expect(withAnswersForBlanks(latest.content, latest.validation)).toEqual({ correctAnswers: { '1': 'concepts' } });
    expect(hasAnswerForEveryBlank({ ...content, text: { en: '{1} {3}' } }, latest.validation)).toBe(false);
  });

  it('marks options whose English texts are the same answer, which students could not be graded apart on', () => {
    const content: FillInBlankContent = {
      text: { en: 'A {1} and a {2}' },
      options: [{ en: 'concept' }, { en: 'form' }, { en: ' Concept' }],
    };
    showForm(FillInBlankForm, content, { correctAnswers: {} });

    expect(getRepeatedOptions(content)).toEqual([0, 2]);
    expect(screen.getAllByText('Another option has this English text')).toHaveLength(2);
  });

  it('finds the translations whose blanks are not those of the English text', () => {
    const content: FillInBlankContent = {
      text: { en: 'A {1} and a {2}', fr: 'Un {2} et un {1}', es: 'Un {1}', de: ' ', pt: '{1} {2} {3}' },
      options: [{ en: 'concept' }, { en: 'form' }],
    };

    expect(getTranslationsWithOtherBlanks(content)).toEqual(['es', 'de', 'pt']);
  });

  it('asks for a match for every item on the left', () => {
    const content = {
      leftItems: [
        { id: '1', text: { en: 'Weight' } },
        { id: '2', text: { en: 'Malaria' } },
      ],
      rightItems: [{ id: 'a', text: { en: 'Finding' } }],
    } as MatchingContent;

    expect(hasMatchForEveryLeftItem(content, { correctMatches: { '1': 'a' } })).toBe(false);
    expect(hasMatchForEveryLeftItem(content, { correctMatches: { '1': 'a', '2': 'a' } })).toBe(true);
  });

  it('drops the matches of a right item that is removed', async () => {
    const user = userEvent.setup();
    const content: MatchingContent = {
      instructions: { en: 'Match' },
      leftItems: [
        { id: '1', text: { en: 'Weight' } },
        { id: '2', text: { en: 'Malaria' } },
      ],
      rightItems: [
        { id: 'a', text: { en: 'Finding' } },
        { id: 'b', text: { en: 'Diagnosis' } },
      ],
    };
    const latest = showForm(MatchingForm, content, { correctMatches: { '1': 'a', '2': 'b' } });

    await user.click(removeButtons()[3]);

    expect(latest.validation.correctMatches).toEqual({ '1': 'a' });
  });

  it('leaves no option correct when the correct one is removed', async () => {
    const user = userEvent.setup();
    const content: MultipleChoiceContent = {
      question: { en: 'Which?' },
      options: [
        { id: 'a', text: { en: 'This' } },
        { id: 'b', text: { en: 'That' } },
        { id: 'c', text: { en: 'Neither' } },
      ],
    };
    const latest = showForm(MultipleChoiceForm, content, { correctAnswers: ['b'] });

    await user.click(removeButtons()[1]);
    expect(latest.validation.correctAnswers).toEqual([]);

    await user.click(screen.getByRole('button', { name: /Add option/ }));
    expect(latest.content.options.map((option) => option.id)).toEqual(['a', 'c', 'b']);
  });

  it('names each correct answer radio button by the option it marks', () => {
    const content: MultipleChoiceContent = {
      question: { en: 'Which?' },
      options: [
        { id: 'a', text: { en: 'This' } },
        { id: 'b', text: { en: 'That' } },
      ],
    };
    showForm(MultipleChoiceForm, content, { correctAnswers: ['b'] });

    // The test translations leave the option's name out of the label, which is the same visible label on every option.
    expect(screen.getAllByRole('radio', { name: 'The correct answer: {{item}}' })).toHaveLength(2);
  });

  it('shows the items of an ordering exercise in the order of its answer', () => {
    const exercise = withItemsInAnswerOrder({
      names: { en: 'Steps' },
      exerciseType: 'ORDERING',
      content: { instructions: { en: 'Order' }, items: ['1', '2', '3'].map((id) => ({ id, text: { en: id } })) },
      validation: { correctOrder: ['2', '3', '1'] },
    });

    expect((exercise.content as OrderingContent).items.map((item) => item.id)).toEqual(['2', '3', '1']);
  });

  it('asks for the encounter type, description and version without which OpenMRS saves no form', () => {
    const { content } = createExerciseContent('FORM_CREATION');
    const requirements = {
      ...(content as FormCreationContent).requirements,
      encounterType: 'Vitals',
      description: { en: 'Vital signs' },
    };

    const hasDetails = (changes = {}) =>
      hasRequiredFormDetails({ ...content, requirements: { ...requirements, ...changes } } as FormCreationContent);

    expect(hasRequiredFormDetails(content as FormCreationContent)).toBe(false);
    expect(hasDetails()).toBe(true);
    expect(hasDetails({ version: '' })).toBe(false);
    expect(hasDetails({ version: 'v1.0' })).toBe(false);
  });

  it('warns about a concept that the server does not have, and about a name without a concept', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenmrsSWR).mockImplementation(
      (url) =>
        ({
          data: url
            ? { data: { results: String(url).includes('5089') ? [{ display: 'Weight (kg)' }] : [] } }
            : undefined,
        }) as never,
    );
    const Host = () => {
      const [value, setValue] = useState('CIEL:5089');
      return <ConceptReferenceInput id="concept" value={value} hasName onChange={setValue} />;
    };
    render(<Host />);
    const input = screen.getByLabelText('Concept uuid or mapping');
    expect(screen.getByText('Weight (kg)')).toBeInTheDocument();
    expect(screen.queryByText(/This server has no concept/)).not.toBeInTheDocument();
    expect(screen.queryByText(/The name alone is not checked/)).not.toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'CIEL:0');
    expect(screen.queryByText(/This server has no concept/)).not.toBeInTheDocument();
    await user.tab();
    expect(screen.getByText(/This server has no concept/)).toBeInTheDocument();

    await user.clear(input);
    await user.tab();
    expect(screen.getByText(/The name alone is not checked/)).toBeInTheDocument();
  });

  it('takes a decimal with the separator of the language or a point, and marks anything else', async () => {
    const user = userEvent.setup();
    vi.mocked(getLocale).mockReturnValue('fr');
    const latest = { value: undefined as number | undefined };
    const Host = () => {
      const [value, setValue] = useState<number>();
      latest.value = value;
      return <DecimalInput id="limit" labelText="Normal high" value={value} onChange={setValue} />;
    };
    render(<Host />);
    const input = screen.getByLabelText('Normal high');

    for (const [typed, value] of [
      ['17,8', 17.8],
      ['17.8', 17.8],
      ['-0,5', -0.5],
    ] as const) {
      await user.clear(input);
      await user.type(input, typed);
      await user.tab();
      expect(latest.value).toBe(value);
      expect(input).toHaveValue(typed);
      expect(input).not.toBeInvalid();
    }
    // 150.000 is a hundred and fifty thousand in French.
    for (const typed of ['1.234,5', '150.000']) {
      await user.clear(input);
      await user.type(input, typed);
      await user.tab();
      expect(input).toBeInvalid();
    }
    await user.clear(input);
    expect(latest.value).toBeUndefined();
  });

  it('asks for the name of a concept that a form question must use, which students look it up by', () => {
    const exercise = (id: string, name: string) =>
      ({
        names: { en: 'Vitals' },
        exerciseType: 'FORM_CREATION',
        content: {
          requirements: {
            name: { en: 'Vitals' },
            description: { en: 'Vitals' },
            pages: [
              {
                label: { en: 'Page' },
                sections: [
                  {
                    label: { en: 'Section' },
                    questions: [
                      {
                        id: { en: 'weight' },
                        label: { en: 'Weight' },
                        questionOptions: { concept: { id, name: { en: name } } },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        },
      }) as unknown as EditableExercise;

    expect(hasEnglishTexts(exercise('CIEL:5089', ''))).toBe(false);
    expect(hasEnglishTexts(exercise('CIEL:5089', 'Weight (kg)'))).toBe(true);
    expect(hasEnglishTexts(exercise('', ''))).toBe(true);
  });

  it('writes the minimum of a question with a point, since forms ignore a limit with a comma', async () => {
    const user = userEvent.setup();
    vi.mocked(useOpenmrsFetchAll).mockReturnValue({ data: undefined } as never);
    const { content } = createExerciseContent('FORM_CREATION');
    const Host = () => {
      const [form, setForm] = useState(content as FormCreationContent);
      return <FormCreationForm id="form" content={form} validation={undefined} onChange={setForm} />;
    };
    render(<Host />);
    await user.click(screen.getByRole('button', { name: /Add page/ }));
    await user.click(screen.getByRole('button', { name: /Add section/ }));
    await user.click(screen.getByRole('button', { name: /Add question/ }));

    await user.type(screen.getByLabelText('Minimum'), '0,5');
    expect(screen.getByLabelText('Minimum')).toHaveValue('0.5');
  });
});

describe('ConceptPicker', () => {
  it("keeps the concept's uuid and its names in each language, and tells whether its values are concepts", async () => {
    const user = userEvent.setup();
    vi.mocked(useDebounce).mockImplementation((value) => value);
    vi.mocked(useOpenmrsSWR).mockReturnValue({
      data: {
        data: {
          results: [
            {
              uuid: 'malaria-test',
              display: 'Malaria test',
              datatype: { name: 'Coded' },
              names: [
                { name: 'Malaria test', locale: 'en', localePreferred: true },
                { name: 'MT', locale: 'en', localePreferred: false },
                { name: 'Test de paludisme', locale: 'fr', localePreferred: true },
              ],
            },
          ],
        },
      },
    } as never);
    const onChange = vi.fn();
    render(<ConceptPicker id="concept" labelText="Concept" value={undefined} onChange={onChange} />);

    await user.type(screen.getByRole('combobox', { name: 'Concept' }), 'mal');
    await user.click(screen.getByRole('option', { name: 'Malaria test' }));

    expect(onChange).toHaveBeenCalledWith(
      { id: 'malaria-test', name: { en: 'Malaria test', fr: 'Test de paludisme' } },
      true,
    );
  });
});
