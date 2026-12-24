import React from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, NumberInput, Select, SelectItem, TextInput } from '@carbon/react';
import {
  type ConceptCreationContent,
  type ConceptRequirements,
  type LocalizedText,
  type NumericProperties,
} from '../../types';
import { useNumericLimits } from '../../utils/exercise-types';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import DecimalInput from './decimal-input.component';
import { type ExerciseTypeFormProps, useEnglishTextError } from './exercise-content';
import ServerNameInput from './server-name-input.component';
import styles from '../editor-page.scss';

type ConceptCreationFormProps = ExerciseTypeFormProps<ConceptCreationContent>;

const datatypes = ['Numeric', 'Coded', 'Text', 'N/A', 'Document', 'Date', 'Time', 'Datetime', 'Boolean', 'Complex'];
const relationships = [
  'SAME-AS',
  'NARROWER-THAN',
  'BROADER-THAN',
  'Associated finding',
  'Associated morphology',
  'Associated procedure',
  'Associated with',
  'Causative agent',
  'Finding site',
  'Has specimen',
  'Laterality',
  'Severity',
];

/** Whether each mapping has the source and code it needs. The grader skips one without them, though students see it. */
export function hasCompleteMappings({ requirements }: ConceptCreationContent) {
  return (requirements.mappings ?? []).every(({ source, code }) => source.trim() && code.trim());
}

/** Whether every limit of a numeric concept that was entered is a number. */
export function hasValidLimits({ requirements }: ConceptCreationContent) {
  return !Object.values(requirements.numericProperties ?? {}).some(Number.isNaN);
}

/** Removes the keys whose value is empty, since the grader reads an empty requirement as one left out. */
function withoutEmpty<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(
      ([, item]) => item !== undefined && item !== '' && !(Array.isArray(item) && item.length === 0),
    ),
  ) as T;
}

/**
 * The concept the student must create. A field left empty means the concept must not have it, except the class and
 * datatype, which are then not checked.
 */
const ConceptCreationForm: React.FC<ConceptCreationFormProps> = ({ id, content, onChange, showErrors }) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  const requirements = content.requirements;
  const name = requirements.name ?? {};
  const numeric = requirements.numericProperties ?? {};
  const change = (changes: Partial<ConceptRequirements>) =>
    onChange({ ...content, requirements: withoutEmpty({ ...requirements, ...changes }) }, undefined);
  const changeName = (changes: Partial<ConceptRequirements['name']>) =>
    change({ name: withoutEmpty({ ...name, ...changes }) });
  const changeNumeric = (changes: Partial<NumericProperties>) =>
    change({ numericProperties: withoutEmpty({ ...numeric, ...changes }) });
  const numericLimits = useNumericLimits();

  const textList = (key: 'synonyms' | 'searchTerms', label: string, itemLabel: (number: number) => string) => (
    <fieldset>
      <legend className="cds--label">{label}</legend>
      <ListEditor<LocalizedText>
        items={name[key] ?? []}
        onChange={(items) => changeName({ [key]: items })}
        createItem={() => ({})}
        addLabel={t('addListItem', 'Add item')}
        itemLabel={(index) => itemLabel(index + 1)}
      >
        {(item, onItemChange, index) => (
          <LocalizedTextInput
            id={`${id}-${key}-${index}`}
            labelText={itemLabel(index + 1)}
            value={item}
            onChange={onItemChange}
            invalidText={englishTextError(item)}
          />
        )}
      </ListEditor>
    </fieldset>
  );

  const conceptList = (key: 'codedProperties' | 'setMembers', label: string, itemLabel: (number: number) => string) => (
    <fieldset>
      <legend className="cds--label">{label}</legend>
      <ListEditor
        items={requirements[key] ?? []}
        onChange={(items) => change({ [key]: items })}
        createItem={() => ({ conceptName: {} })}
        addLabel={t('addListItem', 'Add item')}
        itemLabel={(index) => itemLabel(index + 1)}
      >
        {(item, onItemChange, index) => (
          <LocalizedTextInput
            id={`${id}-${key}-${index}`}
            labelText={itemLabel(index + 1)}
            helperText={t(
              'existingConceptNameHelper',
              'The name the dictionary shows for the concept in this language',
            )}
            value={item.conceptName}
            onChange={(conceptName) => onItemChange({ conceptName })}
            invalidText={englishTextError(item.conceptName)}
          />
        )}
      </ListEditor>
    </fieldset>
  );

  return (
    <>
      <LocalizedTextInput
        id={`${id}-instructions`}
        labelText={t('instructions', 'Instructions')}
        value={content.instructions}
        onChange={(instructions) => onChange({ ...content, instructions }, undefined)}
        invalidText={englishTextError(content.instructions, { optional: true })}
        multiline
      />
      <LocalizedTextInput
        id={`${id}-hint`}
        labelText={t('hintOptional', 'Hint (optional)')}
        value={content.hint}
        onChange={(hint) => onChange({ ...content, hint }, undefined)}
        invalidText={englishTextError(content.hint, { optional: true })}
      />
      <p className="cds--label">
        {t(
          'conceptToCreate',
          'The concept the student must create. A field left empty means the concept must not have it, except the class and datatype, which are then not checked.',
        )}
      </p>
      <div className={styles.row}>
        <LocalizedTextInput
          id={`${id}-primary-name`}
          labelText={t('fullySpecifiedName', 'Fully specified name')}
          value={name.primary}
          onChange={(primary) => changeName({ primary })}
          invalidText={englishTextError(name.primary, { optional: true })}
        />
        <LocalizedTextInput
          id={`${id}-short-name`}
          labelText={t('shortName', 'Short name')}
          value={name.shortName}
          onChange={(shortName) => changeName({ shortName })}
          invalidText={englishTextError(name.shortName, { optional: true })}
        />
      </div>
      {textList('synonyms', t('synonymsLabel', 'Synonyms'), (number) => t('synonym', 'Synonym {{number}}', { number }))}
      {textList('searchTerms', t('searchTermsLabel', 'Search terms'), (number) =>
        t('searchTerm', 'Search term {{number}}', { number }),
      )}
      <LocalizedTextInput
        id={`${id}-description`}
        labelText={t('description', 'Description')}
        value={requirements.description}
        onChange={(description) => change({ description })}
        invalidText={englishTextError(requirements.description, { optional: true })}
        multiline
      />
      <div className={styles.row}>
        <ServerNameInput
          id={`${id}-class`}
          resource="conceptclass"
          labelText={t('class', 'Class')}
          helperText={t('conceptClassHelper', 'Such as Finding, Diagnosis or Test')}
          value={requirements.class ?? ''}
          onChange={(conceptClass) => change({ class: conceptClass })}
        />
        <Select
          id={`${id}-datatype`}
          labelText={t('datatype', 'Datatype')}
          value={requirements.datatype ?? ''}
          onChange={(event) =>
            change({
              datatype: event.target.value,
              // The grader checks numeric and coded properties whenever they are there, so they go with the datatype.
              numericProperties: event.target.value === 'Numeric' ? { allowDecimal: false } : undefined,
              codedProperties: event.target.value === 'Coded' ? requirements.codedProperties : undefined,
            })
          }
        >
          <SelectItem value="" text={t('notChecked', 'Not checked')} />
          {datatypes.map((datatype) => (
            <SelectItem key={datatype} value={datatype} text={datatype} />
          ))}
        </Select>
        <TextInput
          id={`${id}-version`}
          labelText={t('version', 'Version')}
          value={requirements.version ?? ''}
          onChange={(event) => change({ version: event.target.value })}
        />
      </div>
      {requirements.datatype === 'Numeric' && (
        <fieldset className={styles.row}>
          <legend className="cds--label">{t('numericProperties', 'Numeric properties')}</legend>
          {numericLimits.map(({ key, label }) => (
            <DecimalInput
              key={key}
              id={`${id}-${key}`}
              labelText={label}
              value={numeric[key]}
              onChange={(value) => changeNumeric({ [key]: value })}
            />
          ))}
          <TextInput
            id={`${id}-units`}
            labelText={t('units', 'Units')}
            value={numeric.units ?? ''}
            onChange={(event) => changeNumeric({ units: event.target.value })}
          />
          <NumberInput
            id={`${id}-precision`}
            label={t('displayPrecision', 'Display precision')}
            min={0}
            allowEmpty
            hideSteppers
            value={numeric.displayPrecision ?? ''}
            onChange={(_, { value }) => changeNumeric({ displayPrecision: value === '' ? undefined : Number(value) })}
          />
          <Checkbox
            id={`${id}-decimal`}
            labelText={t('allowDecimal', 'Allow decimal')}
            checked={numeric.allowDecimal ?? false}
            onChange={(_, { checked }) => changeNumeric({ allowDecimal: checked })}
          />
        </fieldset>
      )}
      {requirements.datatype === 'Coded' &&
        conceptList('codedProperties', t('answersLabel', 'Answers'), (number) =>
          t('answer', 'Answer {{number}}', { number }),
        )}
      <Checkbox
        id={`${id}-is-set`}
        labelText={t('isSet', 'Is set')}
        checked={requirements.isSet ?? false}
        onChange={(_, { checked }) =>
          change({ isSet: checked || undefined, setMembers: checked ? requirements.setMembers : undefined })
        }
      />
      {requirements.isSet &&
        conceptList('setMembers', t('setMembersLabel', 'Set members'), (number) =>
          t('setMember', 'Set member {{number}}', { number }),
        )}
      <fieldset>
        <legend className="cds--label">{t('mappingsLabel', 'Mappings')}</legend>
        <ListEditor
          items={requirements.mappings ?? []}
          onChange={(mappings) => change({ mappings })}
          createItem={() => ({ relationship: 'SAME-AS', source: '', code: '' })}
          addLabel={t('addMapping', 'Add mapping')}
          itemLabel={(index) => t('mapping', 'Mapping {{number}}', { number: index + 1 })}
        >
          {(mapping, onMappingChange, index) => (
            <div className={styles.row}>
              <Select
                id={`${id}-mapping-${index}-relationship`}
                labelText={t('relationship', 'Relationship')}
                value={mapping.relationship}
                onChange={(event) => onMappingChange({ ...mapping, relationship: event.target.value })}
              >
                {relationships.map((relationship) => (
                  <SelectItem key={relationship} value={relationship} text={relationship} />
                ))}
              </Select>
              <ServerNameInput
                id={`${id}-mapping-${index}-source`}
                resource="conceptsource"
                labelText={t('source', 'Source')}
                value={mapping.source}
                onChange={(source) => onMappingChange({ ...mapping, source })}
                invalidText={showErrors && !mapping.source.trim() ? t('enterSource', 'Enter the source') : undefined}
              />
              <TextInput
                id={`${id}-mapping-${index}-code`}
                labelText={t('code', 'Code')}
                value={mapping.code}
                onChange={(event) => onMappingChange({ ...mapping, code: event.target.value })}
                invalid={showErrors && !mapping.code.trim()}
                invalidText={t('enterCode', 'Enter the code')}
              />
            </div>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
};

export default ConceptCreationForm;
