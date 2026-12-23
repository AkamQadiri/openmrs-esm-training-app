import React from 'react';
import { useTranslation } from 'react-i18next';
import { RadioButton } from '@carbon/react';
import { type MultipleChoiceContent } from '../../types';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps, nextLetterId, useEnglishTextError } from './exercise-content';

/** The most options the multiple choice schema allows. */
const MAX_OPTIONS = 10;

type MultipleChoiceValidation = { correctAnswer?: string };
type MultipleChoiceFormProps = ExerciseTypeFormProps<MultipleChoiceContent, MultipleChoiceValidation>;

/** Whether one of the options is chosen as the correct answer. */
export function hasCorrectOption(content: MultipleChoiceContent, validation: MultipleChoiceValidation) {
  return content.options.some((option) => option.id === validation.correctAnswer);
}

const MultipleChoiceForm: React.FC<MultipleChoiceFormProps> = ({ id, content, validation, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  const optionLabel = (index: number) => t('optionNumber', 'Option {{number}}', { number: index + 1 });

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
      <fieldset>
        <legend className="cds--label">{t('optionsAndCorrectAnswer', 'Options, with the correct one chosen')}</legend>
        <ListEditor
          items={content.options}
          onChange={(options) => {
            const keepsAnswer = options.some((option) => option.id === validation.correctAnswer);
            onChange({ ...content, options }, keepsAnswer ? validation : {});
          }}
          createItem={
            content.options.length < MAX_OPTIONS
              ? () => ({ id: nextLetterId(content.options.map((option) => option.id)), text: {} })
              : undefined
          }
          addLabel={t('addOption', 'Add option')}
          itemLabel={optionLabel}
        >
          {(option, onOptionChange, index) => (
            <>
              <LocalizedTextInput
                id={`${id}-option-${index}`}
                labelText={optionLabel(index)}
                value={option.text}
                onChange={(text) => onOptionChange({ ...option, text })}
                invalidText={englishTextError(option.text)}
              />
              <RadioButton
                id={`${id}-correct-${index}`}
                name={`${id}-correct`}
                labelText={t('correctAnswerLabel', 'The correct answer')}
                // The visible label is the same on every option, so the name says which option it marks.
                aria-label={t('correctAnswerForItem', 'The correct answer: {{item}}', { item: optionLabel(index) })}
                checked={validation.correctAnswer === option.id}
                onChange={() => onChange(content, { correctAnswer: option.id })}
              />
            </>
          )}
        </ListEditor>
      </fieldset>
      <LocalizedTextInput
        id={`${id}-hint`}
        labelText={t('hintOptional', 'Hint (optional)')}
        value={content.hint}
        onChange={(hint) => onChange({ ...content, hint }, validation)}
        invalidText={englishTextError(content.hint, { optional: true })}
      />
    </>
  );
};

export default MultipleChoiceForm;
