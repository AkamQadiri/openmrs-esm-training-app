import React from 'react';
import { useTranslation } from 'react-i18next';
import { type OrderingContent, type QuestionSetContent } from '../../types';
import ListEditor from '../list-editor.component';
import {} from '../authoring.resource';
import LocalizedTextInput from '../localized-text-input.component';
import {
  type ExerciseContent,
  type ExerciseTypeFormProps,
  getQuestions,
  randomNumberId,
  useEnglishTextError,
} from './exercise-content';

type OrderingFormProps = ExerciseTypeFormProps<OrderingContent, { correctOrder: string[] }>;

/**
 * Puts the items of an ordering exercise in the order of its answer, which the form shows them in. An exercise made
 * elsewhere, such as through REST, can store them in another order.
 */
export function withItemsInAnswerOrder<E extends ExerciseContent>(exercise: E): E {
  if (exercise.exerciseType === 'QUESTION_SET') {
    const questions = getQuestions(exercise).map(({ id, type, content, validation }) => ({
      id,
      type,
      content: withItemsInAnswerOrder({ exerciseType: type, content, validation }).content,
    }));
    return { ...exercise, content: { ...exercise.content, questions } as QuestionSetContent };
  }
  if (exercise.exerciseType !== 'ORDERING') {
    return exercise;
  }
  const content = exercise.content as OrderingContent;
  const order = (exercise.validation as { correctOrder?: string[] })?.correctOrder ?? [];
  const position = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return {
    ...exercise,
    content: { ...content, items: [...content.items].sort((a, b) => position(a.id) - position(b.id)) },
  };
}

/** The items are written in the right order, which is the answer; students get them shuffled. */
const OrderingForm: React.FC<OrderingFormProps> = ({ id, content, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  const itemLabel = (index: number) => t('itemNumber', 'Item {{number}}', { number: index + 1 });

  return (
    <>
      <LocalizedTextInput
        id={`${id}-instructions`}
        labelText={t('instructions', 'Instructions')}
        value={content.instructions}
        onChange={(instructions) =>
          onChange({ ...content, instructions }, { correctOrder: content.items.map((item) => item.id) })
        }
        multiline
        invalidText={englishTextError(content.instructions)}
      />
      <fieldset>
        <legend className="cds--label">
          {t('itemsInRightOrder', 'The items in the right order. Students get them shuffled.')}
        </legend>
        <ListEditor
          items={content.items}
          onChange={(items) => onChange({ ...content, items }, { correctOrder: items.map((item) => item.id) })}
          createItem={() => ({ id: randomNumberId(content.items.map((item) => item.id)), text: {} })}
          addLabel={t('addListItem', 'Add item')}
          itemLabel={itemLabel}
        >
          {(item, onItemChange, index) => (
            <LocalizedTextInput
              id={`${id}-item-${index}`}
              labelText={itemLabel(index)}
              value={item.text}
              onChange={(text) => onItemChange({ ...item, text })}
              invalidText={englishTextError(item.text)}
            />
          )}
        </ListEditor>
      </fieldset>
    </>
  );
};

export default OrderingForm;
