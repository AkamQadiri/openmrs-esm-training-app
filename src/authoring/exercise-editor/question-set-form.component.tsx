import React from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { type ExerciseFeedback, type Question, type QuestionSetContent, type QuestionType } from '../../types';
import { useExerciseTypeLabels } from '../../utils/exercise-types';
import { showConfirmModal } from '../../utils/confirm';
import { type EditableExercise } from '../authoring.resource';
import ListEditor from '../list-editor.component';
import { HintField, InstructionsField } from './text-fields.component';
import { createExerciseContent, getQuestions, nextNumberId, type QuestionDraft } from './exercise-content';
import QuestionForm, { FeedbackFields } from './question-form.component';
import styles from '../editor-page.scss';

/** The fewest and most questions the schema allows. */
export const MIN_QUESTIONS = 2;
const MAX_QUESTIONS = 30;

const questionTypes: Array<QuestionType> = ['MULTIPLE_CHOICE', 'TRUE_FALSE', 'FILL_IN_BLANK', 'MATCHING', 'ORDERING'];

type QuestionItem = QuestionDraft & { id: string };

interface QuestionSetFormProps {
  id: string;
  exercise: EditableExercise;
  onChange: (changes: Partial<EditableExercise>) => void;
  onUploadingChange: (isUploading: boolean) => void;
  showErrors: boolean;
}

/** Edits the questions of an exercise with several. Once students have answered them, the same questions stay. */
const QuestionSetForm: React.FC<QuestionSetFormProps> = ({ id, exercise, onChange, onUploadingChange, showErrors }) => {
  const { t } = useTranslation();
  const typeLabels = useExerciseTypeLabels();
  const content = exercise.content as QuestionSetContent;
  const questions = getQuestions(exercise);
  const questionLabel = (index: number) => t('questionNumber', 'Question {{number}}', { number: index + 1 });

  const changeContent = (changes: Partial<QuestionSetContent>) => onChange({ content: { ...content, ...changes } });

  const changeQuestions = (changed: Array<QuestionItem>) => {
    const byId = <T,>(value: (question: QuestionItem) => T) =>
      Object.fromEntries(changed.map((question) => [question.id, value(question)]).filter(([, part]) => part));
    onChange({
      content: {
        ...content,
        questions: changed.map(({ id, type, content }) => ({ id, type, content }) as Question),
      },
      validation: { questions: byId((question) => question.validation) },
      feedback: { ...exercise.feedback, questions: byId((question) => question.feedback) } as ExerciseFeedback,
    });
  };

  const newQuestion = (id: string, type: QuestionType): QuestionItem => {
    const { content, validation } = createExerciseContent(type);
    return { id, type, content: content as QuestionDraft['content'], validation };
  };

  const questionFields = (
    question: QuestionItem,
    onQuestionChange: (question: QuestionItem) => void,
    index: number,
  ) => {
    const change = (changes: Partial<QuestionDraft>) => onQuestionChange({ ...question, ...changes });
    const questionId = `${id}-${question.id}`;
    return (
      <>
        <Select
          id={`${questionId}-type`}
          labelText={t('questionTypeOf', '{{question}}: type', { question: questionLabel(index) })}
          value={question.type}
          readOnly={exercise.answered}
          onChange={(event) => {
            // Carbon's read-only select still changes on a typed letter.
            if (exercise.answered) {
              return;
            }
            const type = event.target.value as QuestionType;
            const { correct, incorrect } = question.feedback ?? {};
            // The messages about options go with them.
            const changeType = () =>
              onQuestionChange({ ...newQuestion(question.id, type), feedback: { correct, incorrect } });
            const { content, validation } = createExerciseContent(question.type);
            if (JSON.stringify([question.content, question.validation]) === JSON.stringify([content, validation])) {
              changeType();
              return;
            }
            showConfirmModal({
              title: t('changeQuestionTypeQuestion', 'Change the type of the question?'),
              explanation: t(
                'changeExerciseTypeExplanation',
                'What you entered for this type, such as the question and its answers, will be lost.',
              ),
              confirmLabel: t('changeType', 'Change type'),
              onConfirm: changeType,
            });
          }}
        >
          {questionTypes.map((type) => (
            <SelectItem key={type} value={type} text={typeLabels[type]} />
          ))}
        </Select>
        <QuestionForm
          id={questionId}
          question={question}
          onChange={change}
          onUploadingChange={onUploadingChange}
          showErrors={showErrors}
        />
        <FeedbackFields
          id={questionId}
          feedback={question.feedback}
          onChange={(feedback) => change({ feedback })}
          showErrors={showErrors}
        />
      </>
    );
  };

  return (
    <>
      <InstructionsField
        id={id}
        value={content.instructions}
        onChange={(instructions) => changeContent({ instructions })}
        showErrors={showErrors}
      />
      <fieldset>
        <legend className="cds--label">{t('questions', 'Questions')}</legend>
        {exercise.answered ? (
          <>
            <p className={styles.note}>
              {t(
                'questionsFixed',
                'Students have answered this exercise, so its questions stay the same ones. To add, remove or replace a question, create a revision of the course.',
              )}
            </p>
            <ol className={styles.questions}>
              {questions.map((question, index) => (
                <li key={question.id} className={styles.form}>
                  {questionFields(
                    question,
                    (changed) =>
                      changeQuestions(questions.map((current) => (current.id === changed.id ? changed : current))),
                    index,
                  )}
                </li>
              ))}
            </ol>
          </>
        ) : (
          <ListEditor
            items={questions}
            onChange={changeQuestions}
            createItem={
              questions.length < MAX_QUESTIONS
                ? () =>
                    newQuestion(
                      nextNumberId(
                        questions.map((question) => question.id),
                        'q',
                      ),
                      'MULTIPLE_CHOICE',
                    )
                : undefined
            }
            addLabel={t('addQuestion', 'Add question')}
            itemLabel={questionLabel}
          >
            {questionFields}
          </ListEditor>
        )}
      </fieldset>
      <HintField id={id} value={content.hint} onChange={(hint) => changeContent({ hint })} showErrors={showErrors} />
    </>
  );
};

export default QuestionSetForm;
