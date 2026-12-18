import React from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, NumberInput, Select, SelectItem, TextInput } from '@carbon/react';
import { type ConceptCreationContent, type ConceptRequirements, type LocalizedText } from '../../types';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps } from './exercise-content';
import styles from '../editor-page.scss';

type ConceptCreationFormProps = ExerciseTypeFormProps<ConceptCreationContent>;
type NumericProperties = NonNullable<ConceptRequirements['numericProperties']>;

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
const numericLimits: Array<keyof NumericProperties> = [
  'lowAbsolute',
  'lowCritical',
  'lowNormal',
  'hiNormal',
  'hiCritical',
  'hiAbsolute',
];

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
const ConceptCreationForm: React.FC<ConceptCreationFormProps> = ({ id, content, onChange }) => {
  const { t } = useTranslation();
  const requirements = content.requirements;
  const name = requirements.name ?? {};
  const numeric = requirements.numericProperties ?? {};
  const change = (changes: Partial<ConceptRequirements>) =>
    onChange({ ...content, requirements: withoutEmpty({ ...requirements, ...changes }) }, undefined);
  const changeName = (changes: Partial<ConceptRequirements['name']>) =>
    change({ name: withoutEmpty({ ...name, ...changes }) });
  const changeNumeric = (changes: Partial<NumericProperties>) =>
    change({ numericProperties: withoutEmpty({ ...numeric, ...changes }) });
  const limitLabels: Record<string, string> = {
    lowAbsolute: t('absoluteLow', 'Absolute low'),
    lowCritical: t('criticalLow', 'Critical low'),
    lowNormal: t('normalLow', 'Normal low'),
    hiNormal: t('normalHigh', 'Normal high'),
    hiCritical: t('criticalHigh', 'Critical high'),
    hiAbsolute: t('absoluteHigh', 'Absolute high'),
  };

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
            value={item.conceptName}
            onChange={(conceptName) => onItemChange({ conceptName })}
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
        multiline
      />
      <LocalizedTextInput
        id={`${id}-hint`}
        labelText={t('hintOptional', 'Hint (optional)')}
        value={content.hint}
        onChange={(hint) => onChange({ ...content, hint }, undefined)}
      />
      <h3 className="cds--label">
        {t(
          'conceptToCreate',
          'The concept the student must create. A field left empty means the concept must not have it, except the class and datatype, which are then not checked.',
        )}
      </h3>
      <div className={styles.row}>
        <LocalizedTextInput
          id={`${id}-primary-name`}
          labelText={t('fullySpecifiedName', 'Fully specified name')}
          value={name.primary}
          onChange={(primary) => changeName({ primary })}
        />
        <LocalizedTextInput
          id={`${id}-short-name`}
          labelText={t('shortName', 'Short name')}
          value={name.shortName}
          onChange={(shortName) => changeName({ shortName })}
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
        multiline
      />
      <div className={styles.row}>
        <TextInput
          id={`${id}-class`}
          labelText={t('class', 'Class')}
          helperText={t('conceptClassHelper', 'Such as Finding, Diagnosis or Test')}
          value={requirements.class ?? ''}
          onChange={(event) => change({ class: event.target.value })}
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
          {numericLimits.map((limit) => (
            <NumberInput
              key={limit}
              id={`${id}-${limit}`}
              label={limitLabels[limit]}
              allowEmpty
              hideSteppers
              value={(numeric[limit] as number) ?? ''}
              onChange={(_, { value }) => changeNumeric({ [limit]: value === '' ? undefined : Number(value) })}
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
              <TextInput
                id={`${id}-mapping-${index}-source`}
                labelText={t('source', 'Source')}
                value={mapping.source}
                onChange={(event) => onMappingChange({ ...mapping, source: event.target.value })}
              />
              <TextInput
                id={`${id}-mapping-${index}-code`}
                labelText={t('code', 'Code')}
                value={mapping.code}
                onChange={(event) => onMappingChange({ ...mapping, code: event.target.value })}
              />
            </div>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
};

export default ConceptCreationForm;
