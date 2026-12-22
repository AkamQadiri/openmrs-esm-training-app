import React from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem } from '@carbon/react';
import { type MatchingContent } from '../../types';
import { useContentLanguage } from '../../utils/content-language';
import { getLocalizedText } from '../../utils/helpers';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps, nextLetterId, nextNumberId, useEnglishTextError } from './exercise-content';

type Matches = { correctMatches: Record<string, string> };
type MatchingFormProps = ExerciseTypeFormProps<MatchingContent, Matches>;

/** Right items have letter ids, so there can be 26 of them at most. */
const MAX_RIGHT_ITEMS = 26;

/** Whether every item on the left has a match, which the student must give. */
export function hasMatchForEveryLeftItem(
  content: MatchingContent,
  { correctMatches }: { correctMatches: Record<string, string> },
) {
  return content.leftItems.every((item) => correctMatches[item.id]);
}

/** Each item on the left is matched to an item on the right; a right item can match several or none. */
const MatchingForm: React.FC<MatchingFormProps> = ({ id, content, validation, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  const language = useContentLanguage();
  const leftLabel = (index: number) =>
    t('firstColumnItemNumber', 'First-column item {{number}}', { number: index + 1 });
  const rightLabel = (index: number) =>
    t('secondColumnItemNumber', 'Second-column item {{number}}', { number: index + 1 });

  // Matches of items that were removed are dropped, since the backend checks every match it has.
  const update = (changed: MatchingContent, matches: Record<string, string>) => {
    const leftIds = changed.leftItems.map((item) => item.id);
    const rightIds = changed.rightItems.map((item) => item.id);
    const correctMatches = Object.fromEntries(
      Object.entries(matches).filter(([left, right]) => leftIds.includes(left) && rightIds.includes(right)),
    );
    onChange(changed, { correctMatches });
  };

  return (
    <>
      <LocalizedTextInput
        id={`${id}-instructions`}
        labelText={t('instructions', 'Instructions')}
        value={content.instructions}
        onChange={(instructions) => update({ ...content, instructions }, validation.correctMatches)}
        multiline
        invalidText={englishTextError(content.instructions)}
      />
      <fieldset>
        <legend className="cds--label">{t('secondColumnItems', 'Items in the second column')}</legend>
        <ListEditor
          items={content.rightItems}
          onChange={(rightItems) => update({ ...content, rightItems }, validation.correctMatches)}
          createItem={
            content.rightItems.length < MAX_RIGHT_ITEMS
              ? () => ({ id: nextLetterId(content.rightItems.map((item) => item.id)), text: {} })
              : undefined
          }
          addLabel={t('addListItem', 'Add item')}
          itemLabel={rightLabel}
        >
          {(item, onItemChange, index) => (
            <LocalizedTextInput
              id={`${id}-right-${index}`}
              labelText={rightLabel(index)}
              value={item.text}
              onChange={(text) => onItemChange({ ...item, text })}
              invalidText={englishTextError(item.text)}
            />
          )}
        </ListEditor>
      </fieldset>
      <fieldset>
        <legend className="cds--label">
          {t('firstColumnItemsWithMatches', 'Items in the first column, with their matches')}
        </legend>
        <ListEditor
          items={content.leftItems}
          onChange={(leftItems) => update({ ...content, leftItems }, validation.correctMatches)}
          createItem={() => ({ id: nextNumberId(content.leftItems.map((item) => item.id)), text: {} })}
          addLabel={t('addListItem', 'Add item')}
          itemLabel={leftLabel}
        >
          {(item, onItemChange, index) => (
            <>
              <LocalizedTextInput
                id={`${id}-left-${index}`}
                labelText={leftLabel(index)}
                value={item.text}
                onChange={(text) => onItemChange({ ...item, text })}
                invalidText={englishTextError(item.text)}
              />
              <Select
                id={`${id}-match-${index}`}
                labelText={t('matchesWith', 'Matches')}
                // The visible label is the same on every item, so the name says which item it matches.
                aria-label={t('matchesWithItem', 'Matches: {{item}}', { item: leftLabel(index) })}
                value={validation.correctMatches[item.id] ?? ''}
                onChange={(event) => update(content, { ...validation.correctMatches, [item.id]: event.target.value })}
              >
                <SelectItem value="" text={t('chooseOption', 'Choose an option')} disabled />
                {content.rightItems.map((right, rightIndex) => (
                  <SelectItem
                    key={right.id}
                    value={right.id}
                    text={getLocalizedText(language, right.text) || rightLabel(rightIndex)}
                  />
                ))}
              </Select>
            </>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
};

export default MatchingForm;
