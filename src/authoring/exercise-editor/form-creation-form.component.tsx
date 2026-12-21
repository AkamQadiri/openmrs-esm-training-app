import React from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, Select, SelectItem, TextInput } from '@carbon/react';
import {
  type FormCreationContent,
  type FormPage,
  type FormQuestion,
  type FormRequirements,
  type FormSection,
} from '../../types';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import { type ExerciseTypeFormProps } from './exercise-content';
import styles from '../editor-page.scss';

type FormCreationFormProps = ExerciseTypeFormProps<FormCreationContent>;

/**
 * Whether the form has an encounter type and a description. The form builder requires both, and an empty requirement
 * means the form must not have it, so without them no student could build the form.
 */
export function hasEncounterTypeAndDescription({ requirements }: FormCreationContent) {
  return Boolean(requirements.encounterType?.trim() && requirements.description?.en?.trim());
}

const renderings = ['text', 'textarea', 'number', 'date', 'datetime', 'select', 'radio', 'checkbox', 'toggle'];

const newQuestion = (): FormQuestion => ({
  id: {},
  label: {},
  type: 'obs',
  required: false,
  questionOptions: { rendering: 'text', concept: { id: '', name: {} }, min: '', max: '' },
});

/**
 * The form the student must build: its details, and its pages, sections and questions in order. A field left empty
 * means the form must not have it, except the form's name, which is then not checked.
 */
const FormCreationForm: React.FC<FormCreationFormProps> = ({ id, content, onChange }) => {
  const { t } = useTranslation();
  const requirements = content.requirements;
  const change = (changes: Partial<FormRequirements>) =>
    onChange({ ...content, requirements: { ...requirements, ...changes } }, undefined);

  const questionFields = (question: FormQuestion, onQuestionChange: (question: FormQuestion) => void, key: string) => {
    const options = question.questionOptions;
    const changeOptions = (changes: Partial<FormQuestion['questionOptions']>) =>
      onQuestionChange({ ...question, questionOptions: { ...options, ...changes } });
    return (
      <>
        <div className={styles.row}>
          <LocalizedTextInput
            id={`${key}-label`}
            labelText={t('label', 'Label')}
            value={question.label}
            onChange={(label) => onQuestionChange({ ...question, label })}
          />
          <LocalizedTextInput
            id={`${key}-id`}
            labelText={t('questionId', 'Question ID')}
            value={question.id}
            onChange={(questionId) => onQuestionChange({ ...question, id: questionId })}
          />
        </div>
        <div className={styles.row}>
          <TextInput
            id={`${key}-type`}
            labelText={t('questionType', 'Question type')}
            helperText={t('questionTypeHelper', 'Such as obs')}
            value={question.type}
            onChange={(event) => onQuestionChange({ ...question, type: event.target.value })}
          />
          <Select
            id={`${key}-rendering`}
            labelText={t('rendering', 'Rendering')}
            value={options.rendering}
            onChange={(event) => changeOptions({ rendering: event.target.value })}
          >
            {[...new Set([...renderings, options.rendering])].map((rendering) => (
              <SelectItem key={rendering} value={rendering} text={rendering} />
            ))}
          </Select>
        </div>
        <div className={styles.row}>
          <TextInput
            id={`${key}-concept`}
            labelText={t('conceptId', 'Concept uuid or mapping')}
            value={options.concept.id}
            onChange={(event) => changeOptions({ concept: { ...options.concept, id: event.target.value } })}
          />
          <LocalizedTextInput
            id={`${key}-concept-name`}
            labelText={t('conceptName', 'Concept name')}
            value={options.concept.name}
            onChange={(name) => changeOptions({ concept: { ...options.concept, name } })}
          />
        </div>
        <div className={styles.row}>
          <TextInput
            id={`${key}-min`}
            labelText={t('minimumAnswers', 'Minimum')}
            value={options.min}
            onChange={(event) => changeOptions({ min: event.target.value })}
          />
          <TextInput
            id={`${key}-max`}
            labelText={t('maximumAnswers', 'Maximum')}
            value={options.max}
            onChange={(event) => changeOptions({ max: event.target.value })}
          />
        </div>
        <Checkbox
          id={`${key}-required`}
          labelText={t('requiredQuestion', 'Required')}
          checked={question.required ?? false}
          onChange={(_, { checked }) => onQuestionChange({ ...question, required: checked })}
        />
      </>
    );
  };

  const sectionFields = (section: FormSection, onSectionChange: (section: FormSection) => void, key: string) => (
    <>
      <LocalizedTextInput
        id={`${key}-label`}
        labelText={t('sectionTitle', 'Section title')}
        value={section.label}
        onChange={(label) => onSectionChange({ ...section, label })}
      />
      <Checkbox
        id={`${key}-expanded`}
        labelText={t('expanded', 'Expanded')}
        checked={section.isExpanded ?? false}
        onChange={(_, { checked }) => onSectionChange({ ...section, isExpanded: checked })}
      />
      <fieldset>
        <legend className="cds--label">{t('questions', 'Questions')}</legend>
        <ListEditor
          items={section.questions}
          onChange={(questions) => onSectionChange({ ...section, questions })}
          createItem={newQuestion}
          addLabel={t('addQuestion', 'Add question')}
          itemLabel={(index) => t('questionNumber', 'Question {{number}}', { number: index + 1 })}
        >
          {(question, onQuestionChange, index) =>
            questionFields(question, onQuestionChange, `${key}-question-${index}`)
          }
        </ListEditor>
      </fieldset>
    </>
  );

  const pageFields = (page: FormPage, onPageChange: (page: FormPage) => void, key: string) => (
    <>
      <LocalizedTextInput
        id={`${key}-label`}
        labelText={t('pageTitle', 'Page title')}
        value={page.label}
        onChange={(label) => onPageChange({ ...page, label })}
      />
      <fieldset>
        <legend className="cds--label">{t('sections', 'Sections')}</legend>
        <ListEditor
          items={page.sections}
          onChange={(sections) => onPageChange({ ...page, sections })}
          createItem={() => ({ label: {}, questions: [] })}
          addLabel={t('addSection', 'Add section')}
          itemLabel={(index) => t('section', 'Section {{number}}', { number: index + 1 })}
        >
          {(section, onSectionChange, index) => sectionFields(section, onSectionChange, `${key}-section-${index}`)}
        </ListEditor>
      </fieldset>
    </>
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
      <p className="cds--label">
        {t(
          'formToCreate',
          "The form the student must build. A field left empty means the form must not have it, except the form's name, which is then not checked.",
        )}
      </p>
      <LocalizedTextInput
        id={`${id}-form-name`}
        labelText={t('name', 'Name')}
        value={requirements.name}
        onChange={(name) => change({ name })}
      />
      <LocalizedTextInput
        id={`${id}-form-description`}
        labelText={t('description', 'Description')}
        value={requirements.description}
        onChange={(description) => change({ description })}
        multiline
      />
      <div className={styles.row}>
        <TextInput
          id={`${id}-form-version`}
          labelText={t('version', 'Version')}
          value={requirements.version}
          onChange={(event) => change({ version: event.target.value })}
        />
        <TextInput
          id={`${id}-encounter-type`}
          labelText={t('encounterType', 'Encounter type')}
          value={requirements.encounterType}
          onChange={(event) => change({ encounterType: event.target.value })}
        />
      </div>
      <Checkbox
        id={`${id}-form-published`}
        labelText={t('formPublished', 'The form is published')}
        checked={requirements.published ?? false}
        onChange={(_, { checked }) => change({ published: checked })}
      />
      <fieldset>
        <legend className="cds--label">{t('pages', 'Pages')}</legend>
        <ListEditor
          items={requirements.pages}
          onChange={(pages) => change({ pages })}
          createItem={() => ({ label: {}, sections: [] })}
          addLabel={t('addPage', 'Add page')}
          itemLabel={(index) => t('page', 'Page {{number}}', { number: index + 1 })}
        >
          {(page, onPageChange, index) => pageFields(page, onPageChange, `${id}-page-${index}`)}
        </ListEditor>
      </fieldset>
    </>
  );
};

export default FormCreationForm;
