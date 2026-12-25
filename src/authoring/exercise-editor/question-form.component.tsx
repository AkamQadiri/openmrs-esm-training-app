import React from 'react';
import { useTranslation } from 'react-i18next';
import { type BaseExerciseContent, type QuestionFeedback } from '../../types';
import LocalizedTextInput from '../localized-text-input.component';
import { type QuestionDraft, useEnglishTextError } from './exercise-content';
import FillInBlankForm from './fill-in-blank-form.component';
import MatchingForm from './matching-form.component';
import MultipleChoiceForm from './multiple-choice-form.component';
import OrderingForm from './ordering-form.component';
import QuestionImageField from './question-image-field.component';
import TrueFalseForm from './true-false-form.component';

interface QuestionFormProps {
  id: string;
  question: QuestionDraft;
  onChange: (changes: Partial<QuestionDraft>) => void;
  onUploadingChange: (isUploading: boolean) => void;
  /** Marks what is missing, after a save was refused. */
  showErrors: boolean;
}

/** Edits one question: what it asks, its right answer and its image. */
const QuestionForm: React.FC<QuestionFormProps> = ({ id, question, onChange, onUploadingChange, showErrors }) => {
  const { type, content, validation, feedback } = question;
  const formProps = {
    id,
    content: content as never,
    validation: validation as never,
    onChange: (content: unknown, validation: unknown, changedFeedback = feedback) =>
      onChange({
        content: content as QuestionDraft['content'],
        validation: validation as object,
        feedback: changedFeedback,
      }),
    showErrors,
  };

  const renderTypeForm = () => {
    switch (type) {
      case 'MULTIPLE_CHOICE':
        return <MultipleChoiceForm {...formProps} feedback={feedback} />;
      case 'TRUE_FALSE':
        return <TrueFalseForm {...formProps} />;
      case 'FILL_IN_BLANK':
        return <FillInBlankForm {...formProps} />;
      case 'MATCHING':
        return <MatchingForm {...formProps} />;
      case 'ORDERING':
        return <OrderingForm {...formProps} />;
    }
  };

  return (
    <>
      {renderTypeForm()}
      <QuestionImageField
        id={id}
        image={(content as BaseExerciseContent).image}
        onChange={(image) => onChange({ content: { ...content, image } as QuestionDraft['content'] })}
        onUploadingChange={onUploadingChange}
        showErrors={showErrors}
      />
    </>
  );
};

interface FeedbackFieldsProps {
  id: string;
  feedback: QuestionFeedback | undefined;
  onChange: (feedback: QuestionFeedback) => void;
  showErrors: boolean;
}

/** Edits the messages for a correct and a wrong answer. */
export const FeedbackFields: React.FC<FeedbackFieldsProps> = ({ id, feedback, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  return (
    <>
      <LocalizedTextInput
        id={`${id}-correct-message`}
        labelText={t('feedbackCorrect', 'Message for a correct answer (optional)')}
        value={feedback?.correct}
        onChange={(correct) => onChange({ ...feedback, correct })}
        invalidText={englishTextError(feedback?.correct, { optional: true })}
        multiline
      />
      <LocalizedTextInput
        id={`${id}-incorrect-message`}
        labelText={t('feedbackIncorrect', 'Message for a wrong answer (optional)')}
        value={feedback?.incorrect}
        onChange={(incorrect) => onChange({ ...feedback, incorrect })}
        invalidText={englishTextError(feedback?.incorrect, { optional: true })}
        multiline
      />
    </>
  );
};

export default QuestionForm;
