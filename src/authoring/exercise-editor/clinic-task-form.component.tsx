import React from 'react';
import { useTranslation } from 'react-i18next';
import { Select, SelectItem, TextInput } from '@carbon/react';
import { OpenmrsDatePicker } from '@openmrs/esm-framework';
import {
  type ClinicAllergy,
  type ClinicCondition,
  type ClinicObservation,
  type ClinicTaskContent,
  type ClinicTaskRequirements,
  type NamedConcept,
} from '../../types';
import { useClinicTaskLabels } from '../../utils/exercise-types';
import { toDate, toDateString } from '../../utils/helpers';
import ListEditor from '../list-editor.component';
import { HintField, InstructionsField } from './text-fields.component';
import ConceptPicker from './concept-picker.component';
import { type ExerciseTypeFormProps } from './exercise-content';
import ServerNameInput from './server-name-input.component';
import styles from '../editor-page.scss';

/** Whether the patient has a name, and everything to record has its concept and value. */
export function isClinicTaskComplete({ requirements }: ClinicTaskContent) {
  const { patient, observations = [], allergies = [], conditions = [] } = requirements;
  return (
    Boolean(patient.givenName.trim() && patient.familyName.trim()) &&
    observations.every(
      ({ concept, value, answer }) => concept && (answer || (value?.trim() && !hasDecimalComma(value))),
    ) &&
    [...allergies, ...conditions].every(({ concept }) => concept) &&
    allergies.every(({ reactions = [] }) => reactions.every(({ concept }) => concept))
  );
}

/** Whether it is a number that OpenMRS would not take, since it writes decimals after a point. */
function hasDecimalComma(value: string | undefined) {
  return /^[-+]?\p{Nd}+[,٫]\p{Nd}+$/u.test(value?.trim());
}

/** The patient the student must register, and what to record for the patient. Only what is filled in is checked. */
const ClinicTaskForm: React.FC<ExerciseTypeFormProps<ClinicTaskContent>> = ({ id, content, onChange, showErrors }) => {
  const { t } = useTranslation();
  const { genders, statuses } = useClinicTaskLabels();
  const { requirements } = content;
  const { patient } = requirements;
  const change = (changes: Partial<ClinicTaskRequirements>) =>
    onChange({ ...content, requirements: { ...requirements, ...changes } }, undefined);
  const changePatient = (changes: Partial<ClinicTaskRequirements['patient']>) =>
    change({ patient: { ...patient, ...changes } });
  const requiredError = (value: unknown) =>
    showErrors && !(typeof value === 'string' ? value.trim() : value)
      ? t('fillInRequired', 'Fill in this field')
      : undefined;
  const conceptProps = (concept: NamedConcept | undefined) => ({ value: concept, invalidText: requiredError(concept) });

  return (
    <>
      <InstructionsField
        id={id}
        value={content.instructions}
        onChange={(instructions) => onChange({ ...content, instructions }, undefined)}
        showErrors={showErrors}
      />
      <HintField
        id={id}
        value={content.hint}
        onChange={(hint) => onChange({ ...content, hint }, undefined)}
        showErrors={showErrors}
      />
      <p className="cds--label">
        {t(
          'clinicTaskToDo',
          'The made-up patient the student must register, and what to record for the patient. What is left empty is not checked.',
        )}
      </p>
      <div className={styles.row}>
        <TextInput
          id={`${id}-given-name`}
          labelText={t('givenName', 'First name')}
          value={patient.givenName}
          onChange={(event) => changePatient({ givenName: event.target.value })}
          maxLength={50}
          invalid={Boolean(requiredError(patient.givenName))}
          invalidText={requiredError(patient.givenName)}
        />
        <TextInput
          id={`${id}-family-name`}
          labelText={t('familyName', 'Family name')}
          value={patient.familyName}
          onChange={(event) => changePatient({ familyName: event.target.value })}
          maxLength={50}
          invalid={Boolean(requiredError(patient.familyName))}
          invalidText={requiredError(patient.familyName)}
        />
      </div>
      <div className={styles.row}>
        <Select
          id={`${id}-gender`}
          labelText={t('sexOptional', 'Sex (optional)')}
          value={patient.gender ?? ''}
          onChange={(event) =>
            changePatient({ gender: (event.target.value || undefined) as ClinicTaskRequirements['patient']['gender'] })
          }
        >
          <SelectItem value="" text={t('notChecked', 'Not checked')} />
          {Object.entries(genders).map(([gender, label]) => (
            <SelectItem key={gender} value={gender} text={label} />
          ))}
        </Select>
        <OpenmrsDatePicker
          id={`${id}-birthdate`}
          labelText={t('dateOfBirthOptional', 'Date of birth (optional)')}
          maxDate={new Date()}
          value={patient.birthdate ? toDate(patient.birthdate) : null}
          onChange={(date) => changePatient({ birthdate: date ? toDateString(date) : undefined })}
        />
      </div>
      <ServerNameInput
        id={`${id}-visit-type`}
        resource="visittype"
        labelText={t('visitTypeOptional', 'Type of the visit to start (optional)')}
        value={requirements.visitType ?? ''}
        onChange={(visitType) => change({ visitType: visitType || undefined })}
      />
      <fieldset>
        <legend className="cds--label">{t('observations', 'Observations')}</legend>
        <ListEditor<Partial<ClinicObservation>>
          items={requirements.observations ?? []}
          onChange={(observations) => change({ observations: observations as Array<ClinicObservation> })}
          createItem={() => ({ value: '' })}
          addLabel={t('addObservation', 'Add observation')}
          itemLabel={(index) => t('observationNumber', 'Observation {{number}}', { number: index + 1 })}
        >
          {(observation, onObservationChange, index) => (
            <div className={styles.row}>
              <ConceptPicker
                id={`${id}-observation-${index}`}
                labelText={t('concept', 'Concept')}
                {...conceptProps(observation.concept)}
                onChange={(concept, isCoded) =>
                  onObservationChange(isCoded ? { concept, answer: undefined } : { concept, value: '' })
                }
              />
              {'answer' in observation ? (
                <ConceptPicker
                  id={`${id}-observation-${index}-answer`}
                  labelText={t('answerToRecord', 'Answer to record')}
                  {...conceptProps(observation.answer)}
                  onChange={(answer) => onObservationChange({ concept: observation.concept, answer })}
                />
              ) : (
                <TextInput
                  id={`${id}-observation-${index}-value`}
                  labelText={t('valueToRecord', 'Value to record')}
                  helperText={t('valueToRecordHelper', 'A number with a point before its decimals, or text')}
                  value={observation.value ?? ''}
                  onChange={(event) => onObservationChange({ ...observation, value: event.target.value })}
                  invalid={hasDecimalComma(observation.value) || Boolean(requiredError(observation.value))}
                  invalidText={
                    hasDecimalComma(observation.value)
                      ? t('enterNumber', 'Enter a number, such as {{example}}', { example: '17.8' })
                      : requiredError(observation.value)
                  }
                />
              )}
            </div>
          )}
        </ListEditor>
      </fieldset>
      <fieldset>
        <legend className="cds--label">{t('allergies', 'Allergies')}</legend>
        <ListEditor<Partial<ClinicAllergy>>
          items={requirements.allergies ?? []}
          onChange={(allergies) => change({ allergies: allergies as Array<ClinicAllergy> })}
          createItem={() => ({})}
          addLabel={t('addAllergy', 'Add allergy')}
          itemLabel={(index) => t('allergyNumber', 'Allergy {{number}}', { number: index + 1 })}
        >
          {(allergy, onAllergyChange, index) => (
            <>
              <div className={styles.row}>
                <ConceptPicker
                  id={`${id}-allergy-${index}`}
                  labelText={t('allergen', 'Allergen')}
                  {...conceptProps(allergy.concept)}
                  onChange={(concept) => onAllergyChange({ ...allergy, concept })}
                />
                <ConceptPicker
                  id={`${id}-allergy-${index}-severity`}
                  labelText={t('severityOptional', 'Severity (optional)')}
                  helperText={t(
                    'severityHelper',
                    'The concept that the allergy form uses: by default mild is CIEL 1498, moderate 1499 and severe 1500.',
                  )}
                  value={allergy.severity}
                  onChange={(severity) => onAllergyChange({ ...allergy, severity })}
                />
              </div>
              <ListEditor<{ concept?: NamedConcept }>
                items={allergy.reactions ?? []}
                onChange={(reactions) => onAllergyChange({ ...allergy, reactions } as Partial<ClinicAllergy>)}
                createItem={() => ({})}
                addLabel={t('addReaction', 'Add reaction')}
                itemLabel={(reactionIndex) => t('reactionNumber', 'Reaction {{number}}', { number: reactionIndex + 1 })}
              >
                {(reaction, onReactionChange, reactionIndex) => (
                  <ConceptPicker
                    id={`${id}-allergy-${index}-reaction-${reactionIndex}`}
                    labelText={t('reactionNumber', 'Reaction {{number}}', { number: reactionIndex + 1 })}
                    {...conceptProps(reaction.concept)}
                    onChange={(concept) => onReactionChange({ concept })}
                  />
                )}
              </ListEditor>
            </>
          )}
        </ListEditor>
      </fieldset>
      <fieldset>
        <legend className="cds--label">{t('conditions', 'Conditions')}</legend>
        <ListEditor<Partial<ClinicCondition>>
          items={requirements.conditions ?? []}
          onChange={(conditions) => change({ conditions: conditions as Array<ClinicCondition> })}
          createItem={() => ({})}
          addLabel={t('addCondition', 'Add condition')}
          itemLabel={(index) => t('conditionNumber', 'Condition {{number}}', { number: index + 1 })}
        >
          {(condition, onConditionChange, index) => (
            <div className={styles.row}>
              <ConceptPicker
                id={`${id}-condition-${index}`}
                labelText={t('condition', 'Condition')}
                {...conceptProps(condition.concept)}
                onChange={(concept) => onConditionChange({ ...condition, concept })}
              />
              <Select
                id={`${id}-condition-${index}-status`}
                labelText={t('clinicalStatusOptional', 'Clinical status (optional)')}
                value={condition.status ?? ''}
                onChange={(event) =>
                  onConditionChange({
                    ...condition,
                    status: (event.target.value || undefined) as ClinicCondition['status'],
                  })
                }
              >
                <SelectItem value="" text={t('notChecked', 'Not checked')} />
                {Object.entries(statuses).map(([status, label]) => (
                  <SelectItem key={status} value={status} text={label} />
                ))}
              </Select>
            </div>
          )}
        </ListEditor>
      </fieldset>
    </>
  );
};

export default ClinicTaskForm;
