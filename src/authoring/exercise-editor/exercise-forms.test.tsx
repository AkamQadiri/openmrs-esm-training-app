import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  type FillInBlankContent,
  type FormCreationContent,
  type MatchingContent,
  type MultipleChoiceContent,
  type OrderingContent,
} from '../../types';
import { ContentLanguageProvider } from '../../utils/content-language';
import { createExerciseContent, type ExerciseTypeFormProps } from './exercise-content';
import FillInBlankForm, {
  getRepeatedOptions,
  getTranslationsWithOtherBlanks,
  hasAnswerForEveryBlank,
  withAnswersForBlanks,
} from './fill-in-blank-form.component';
import { hasEncounterTypeAndDescription } from './form-creation-form.component';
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

  it('makes the first option correct when the correct one is removed', async () => {
    const user = userEvent.setup();
    const content: MultipleChoiceContent = {
      question: { en: 'Which?' },
      options: [
        { id: 'a', text: { en: 'This' } },
        { id: 'b', text: { en: 'That' } },
        { id: 'c', text: { en: 'Neither' } },
      ],
    };
    const latest = showForm(MultipleChoiceForm, content, { correctAnswer: 'b' });

    await user.click(removeButtons()[1]);
    expect(latest.validation.correctAnswer).toBe('a');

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
    showForm(MultipleChoiceForm, content, { correctAnswer: 'b' });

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

  it('asks for the encounter type and description that the form builder requires', () => {
    const { content } = createExerciseContent('FORM_CREATION');
    const requirements = {
      ...(content as FormCreationContent).requirements,
      encounterType: 'Vitals',
      description: { en: 'Vital signs' },
    };

    expect(hasEncounterTypeAndDescription(content as FormCreationContent)).toBe(false);
    expect(hasEncounterTypeAndDescription({ ...content, requirements } as FormCreationContent)).toBe(true);
  });
});
