import React from 'react';
import {
  type BaseExerciseContent,
  type FillInBlankResponse,
  type MatchingResponse,
  type MultipleChoiceResponse,
  type OrderingResponse,
  type Question,
  type TrueFalseResponse,
} from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedMedia, getLocalizedText, getMediaUrl } from '../../../utils/helpers';
import { MediaBlock } from '../lessons/lesson-content-block.component';
import { type AnswerInputProps } from './answer-input';
import FillInBlank from './fill-in-blank.component';
import Matching from './matching.component';
import MultipleChoice from './multiple-choice.component';
import Ordering from './ordering.component';
import TrueFalse from './true-false.component';
import styles from './exercise-viewer.scss';

/** An exercise with one question, or one question of an exercise with several. */
export type SingleQuestion = Omit<Question, 'id'>;

interface QuestionInputsProps extends Omit<AnswerInputProps<unknown, unknown>, 'content'> {
  question: SingleQuestion;
  shuffleSeed: string;
}

/** Renders the inputs for the question's type. */
const QuestionInputs: React.FC<QuestionInputsProps> = ({ question, initialResponse, shuffleSeed, ...props }) => {
  const { type, content } = question as Question;
  switch (type) {
    case 'MULTIPLE_CHOICE':
      return (
        <MultipleChoice
          content={content}
          initialResponse={initialResponse as MultipleChoiceResponse}
          shuffleSeed={shuffleSeed}
          {...props}
        />
      );
    case 'TRUE_FALSE':
      return <TrueFalse content={content} initialResponse={initialResponse as TrueFalseResponse} {...props} />;
    case 'FILL_IN_BLANK':
      return <FillInBlank content={content} initialResponse={initialResponse as FillInBlankResponse} {...props} />;
    case 'MATCHING':
      return <Matching content={content} initialResponse={initialResponse as MatchingResponse} {...props} />;
    case 'ORDERING':
      return <Ordering content={content} initialResponse={initialResponse as OrderingResponse} {...props} />;
  }
};

/** What to do in the exercise or question, if it says so. */
export const Instructions: React.FC<{ content: BaseExerciseContent }> = ({ content: { instructions } }) => {
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const text = getLocalizedText(language, instructions);
  return text ? (
    <p className={styles.instructions} {...languageOf(instructions)}>
      {text}
    </p>
  ) : null;
};

/** The image shown with the exercise or question, if it has one. */
export const QuestionImage: React.FC<{ content: BaseExerciseContent }> = ({ content: { image } }) => {
  const language = useContentLanguage();
  const localizedImage = image && getLocalizedMedia(language, image);
  const src = image && getMediaUrl(localizedImage);
  // Keyed by the address, so that a new file gets another chance to load.
  return src ? <MediaBlock key={src} kind="image" properties={localizedImage} src={src} /> : null;
};

export default QuestionInputs;
