import React from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { blankPattern } from '../../courses/course-content/exercises/fill-in-blank.component';
import { type FillInBlankContent, type LocalizedText } from '../../types';
import { isSameAnswer } from '../../utils/helpers';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps, useEnglishTextError } from './exercise-content';

type Answers = { correctAnswers: Record<string, string> };
type FillInBlankFormProps = ExerciseTypeFormProps<FillInBlankContent, Answers>;

/** The blank ids in a text, which marks each blank as {1}, {2} and so on; the English text by default. */
function getBlankIds(content: FillInBlankContent, language = 'en') {
  return [...new Set([...(content.text?.[language] ?? '').matchAll(blankPattern)].map((match) => match[1]))];
}

/**
 * The languages whose text has other blanks than the English text, where students could not fill them in as the
 * answer expects.
 */
export function getTranslationsWithOtherBlanks(content: FillInBlankContent) {
  const blanks = getBlankIds(content).sort().join();
  return Object.keys(content.text ?? {}).filter(
    (language) => language !== 'en' && getBlankIds(content, language).sort().join() !== blanks,
  );
}

/**
 * The indexes of the options whose English text another option has too, as the server compares answers. Students answer
 * with the English text, so they could not be graded apart.
 */
export function getRepeatedOptions(content: FillInBlankContent) {
  const texts = content.options.map((option) => option.en ?? '');
  return texts
    .map((text, index) => index)
    .filter(
      (index) => texts[index].trim() && texts.some((other, i) => i !== index && isSameAnswer(other, texts[index])),
    );
}

/** Whether every blank in the text has an answer. A blank without one is not graded, so any answer would pass. */
export function hasAnswerForEveryBlank(content: FillInBlankContent, { correctAnswers }: Answers) {
  return getBlankIds(content).every((blank) => correctAnswers[blank]);
}

/**
 * Keeps only the answers of blanks that are in the text, since the backend checks every answer it has. The form keeps
 * the others while the text is edited, so that an answer is not lost while its blank is being retyped.
 */
export function withAnswersForBlanks(content: FillInBlankContent, { correctAnswers }: Answers): Answers {
  const blanks = getBlankIds(content);
  return {
    correctAnswers: Object.fromEntries(Object.entries(correctAnswers).filter(([blank]) => blanks.includes(blank))),
  };
}

/**
 * The correct answer of a blank is the English text of an option, which the backend grades against. Answers are kept
 * only for options that still exist.
 */
const FillInBlankForm: React.FC<FillInBlankFormProps> = ({ id, content, validation, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  const optionLabel = (index: number) => t('optionNumber', 'Option {{number}}', { number: index + 1 });
  const blankIds = getBlankIds(content);
  const optionTexts = content.options.map((option) => option.en).filter(Boolean);
  const repeatedOptions = getRepeatedOptions(content);

  const update = (changed: FillInBlankContent, answers: Record<string, string>) => {
    const texts = changed.options.map((option) => option.en);
    const correctAnswers = Object.fromEntries(Object.entries(answers).filter(([, answer]) => texts.includes(answer)));
    onChange(changed, { correctAnswers });
  };

  // An option's answers follow it when its English text changes.
  const changeOption = (index: number, text: LocalizedText) => {
    const previous = content.options[index].en;
    const answers = Object.fromEntries(
      Object.entries(validation.correctAnswers).map(([blank, answer]) => [
        blank,
        answer === previous ? text.en : answer,
      ]),
    );
    update({ ...content, options: content.options.map((option, i) => (i === index ? text : option)) }, answers);
  };

  return (
    <>
      <LocalizedTextInput
        id={`${id}-instructions`}
        labelText={t('instructionsOptional', 'Instructions (optional)')}
        value={content.instructions}
        onChange={(instructions) => update({ ...content, instructions }, validation.correctAnswers)}
        invalidText={englishTextError(content.instructions, { optional: true })}
      />
      <LocalizedTextInput
        id={`${id}-text`}
        labelText={t('textWithBlanks', 'Text with blanks')}
        helperText={t('textWithBlanksHelper', 'Write {1}, {2} and so on where the blanks go.')}
        value={content.text}
        onChange={(text) => update({ ...content, text }, validation.correctAnswers)}
        multiline
        invalidText={englishTextError(content.text)}
      />
      <fieldset>
        <legend className="cds--label">{t('blankOptions', 'Options students choose from')}</legend>
        <ListEditor
          items={content.options}
          onChange={(options) => update({ ...content, options }, validation.correctAnswers)}
          createItem={() => ({})}
          addLabel={t('addOption', 'Add option')}
          itemLabel={optionLabel}
        >
          {(option, _, index) => (
            <LocalizedTextInput
              id={`${id}-option-${index}`}
              labelText={optionLabel(index)}
              value={option}
              onChange={(text) => changeOption(index, text ?? {})}
              invalidText={
                repeatedOptions.includes(index)
                  ? t('optionTextRepeated', 'Another option has this English text')
                  : englishTextError(option)
              }
            />
          )}
        </ListEditor>
      </fieldset>
      {blankIds.map((blank) => (
        <Select
          key={blank}
          id={`${id}-answer-${blank}`}
          labelText={t('answerForBlank', 'Correct answer for {{blank}}', { blank: `{${blank}}` })}
          value={validation.correctAnswers[blank] ?? ''}
          onChange={(event) => update(content, { ...validation.correctAnswers, [blank]: event.target.value })}
        >
          <SelectItem value="" text={t('chooseOption', 'Choose an option')} disabled />
          {/* Students can put an option in one blank only, so an option another blank has is not offered. Answers are
              compared without case and surrounding spaces, as the server does. */}
          {optionTexts.map((text, index) => (
            <SelectItem
              key={index}
              value={text}
              text={text}
              disabled={Object.entries(validation.correctAnswers).some(
                ([otherBlank, answer]) =>
                  otherBlank !== blank && blankIds.includes(otherBlank) && isSameAnswer(answer, text),
              )}
            />
          ))}
        </Select>
      ))}
      <LocalizedTextInput
        id={`${id}-hint`}
        labelText={t('hintOptional', 'Hint (optional)')}
        value={content.hint}
        onChange={(hint) => update({ ...content, hint }, validation.correctAnswers)}
        invalidText={englishTextError(content.hint, { optional: true })}
      />
    </>
  );
};

export default FillInBlankForm;
