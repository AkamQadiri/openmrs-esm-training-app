import React from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, RadioButton } from '@carbon/react';
import { type LocalizedText, type MultipleChoiceContent, type QuestionFeedback } from '../../types';
import ListEditor from '../list-editor.component';
import { HintField } from './text-fields.component';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps, nextLetterId, useEnglishTextError } from './exercise-content';

/** The most options the multiple choice schema allows. */
const MAX_OPTIONS = 10;

type MultipleChoiceValidation = { correctAnswers: string[] };

interface MultipleChoiceFormProps extends ExerciseTypeFormProps<MultipleChoiceContent, MultipleChoiceValidation> {
  feedback: QuestionFeedback | undefined;
}

/** Whether an option is chosen as a correct answer. */
export function hasCorrectOption(content: MultipleChoiceContent, { correctAnswers }: MultipleChoiceValidation) {
  return content.options.some((option) => correctAnswers.includes(option.id));
}

const MultipleChoiceForm: React.FC<MultipleChoiceFormProps> = ({
  id,
  content,
  validation,
  onChange,
  showErrors,
  feedback,
}) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  const { correctAnswers } = validation;
  const { multipleAnswers = false } = content;
  const optionLabel = (index: number) => t('optionNumber', 'Option {{number}}', { number: index + 1 });
  const changeOptionFeedback = (optionId: string, text: LocalizedText | undefined) => {
    const { [optionId]: _, ...others } = feedback?.options ?? {};
    onChange(content, validation, { ...feedback, options: text ? { ...others, [optionId]: text } : others });
  };
  // A new option can get the id of a removed one, whose message and right answer must not come back with it.
  const changeOptions = (options: MultipleChoiceContent['options']) => {
    const isKept = (optionId: string) => options.some((option) => option.id === optionId);
    onChange(
      { ...content, options },
      { correctAnswers: correctAnswers.filter(isKept) },
      feedback?.options && {
        ...feedback,
        options: Object.fromEntries(Object.entries(feedback.options).filter(([optionId]) => isKept(optionId))),
      },
    );
  };

  return (
    <>
      <LocalizedTextInput
        id={`${id}-question`}
        labelText={t('question', 'Question')}
        value={content.question}
        onChange={(question) => onChange({ ...content, question }, validation)}
        multiline
        invalidText={englishTextError(content.question)}
      />
      <Checkbox
        id={`${id}-multiple`}
        labelText={t('multipleAnswers', 'Students can choose several options, and must choose every right one')}
        checked={multipleAnswers}
        onChange={(_, { checked }) =>
          onChange(
            { ...content, multipleAnswers: checked || undefined },
            { correctAnswers: checked ? correctAnswers : correctAnswers.slice(0, 1) },
          )
        }
      />
      <Checkbox
        id={`${id}-shuffle`}
        labelText={t('shuffleOptions', 'Show the options in a different order each time')}
        checked={content.shuffleOptions ?? false}
        onChange={(_, { checked }) => onChange({ ...content, shuffleOptions: checked || undefined }, validation)}
      />
      <fieldset>
        <legend className="cds--label">
          {multipleAnswers
            ? t('optionsAndCorrectAnswers', 'Options, with the correct ones chosen')
            : t('optionsAndCorrectAnswer', 'Options, with the correct one chosen')}
        </legend>
        <ListEditor
          items={content.options}
          onChange={changeOptions}
          createItem={
            content.options.length < MAX_OPTIONS
              ? () => ({ id: nextLetterId(content.options.map((option) => option.id)), text: {} })
              : undefined
          }
          addLabel={t('addOption', 'Add option')}
          itemLabel={optionLabel}
        >
          {(option, onOptionChange, index) => {
            const correctProps = {
              id: `${id}-correct-${index}`,
              labelText: multipleAnswers
                ? t('correctAnswerOneOf', 'A correct answer')
                : t('correctAnswerLabel', 'The correct answer'),
              // The visible label is the same on every option, so the name says which option it marks.
              'aria-label': t('correctAnswerForItem', 'The correct answer: {{item}}', { item: optionLabel(index) }),
              checked: correctAnswers.includes(option.id),
            };
            return (
              <>
                <LocalizedTextInput
                  id={`${id}-option-${index}`}
                  labelText={optionLabel(index)}
                  value={option.text}
                  onChange={(text) => onOptionChange({ ...option, text })}
                  invalidText={englishTextError(option.text)}
                />
                {multipleAnswers ? (
                  <Checkbox
                    {...correctProps}
                    onChange={(_, { checked }) =>
                      onChange(content, {
                        correctAnswers: checked
                          ? [...correctAnswers, option.id]
                          : correctAnswers.filter((answer) => answer !== option.id),
                      })
                    }
                  />
                ) : (
                  <RadioButton
                    {...correctProps}
                    name={`${id}-correct`}
                    onChange={() => onChange(content, { correctAnswers: [option.id] })}
                  />
                )}
                <LocalizedTextInput
                  id={`${id}-option-${index}-feedback`}
                  labelText={t('optionFeedback', 'Message to students who chose it (optional)')}
                  value={feedback?.options?.[option.id]}
                  onChange={(text) => changeOptionFeedback(option.id, text)}
                  invalidText={englishTextError(feedback?.options?.[option.id], { optional: true })}
                />
              </>
            );
          }}
        </ListEditor>
      </fieldset>
      <HintField
        id={id}
        value={content.hint}
        onChange={(hint) => onChange({ ...content, hint }, validation)}
        showErrors={showErrors}
      />
    </>
  );
};

export default MultipleChoiceForm;
