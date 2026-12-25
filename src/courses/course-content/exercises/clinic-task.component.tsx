import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { type ClinicTaskContent, type ClinicTaskResponse, type LocalizedText } from '../../../types';
import { useContentLanguage } from '../../../utils/content-language';
import { useClinicTaskLabels } from '../../../utils/exercise-types';
import { formatLongDate, getLocalizedText } from '../../../utils/helpers';
import { type AnswerInputProps } from './answer-input';
import RequirementField from './requirement-field.component';
import requirementStyles from './requirements.scss';
import styles from './clinic-task.scss';

/* Lists in the requirements have no ids and do not change while shown, so they are keyed by index. */
const ClinicTask: React.FC<AnswerInputProps<ClinicTaskContent, ClinicTaskResponse>> = ({
  content,
  onResponseChange,
  initialResponse,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const { genders, statuses } = useClinicTaskLabels();
  const localize = (text: LocalizedText) => getLocalizedText(language, text);
  const { patient, visitType, observations = [], allergies = [], conditions = [] } = content.requirements;

  // What the student does in O3 is the answer, so there is nothing to enter here.
  useEffect(() => {
    onResponseChange({}, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <h2>{t('requirements', 'Requirements')}</h2>
      <p>
        {t(
          'clinicTaskHowTo',
          'Register this made-up patient, then record the rest in the patient chart. Come back here to check your work.',
        )}
      </p>

      <section className={styles.step}>
        <h3>{t('registerPatient', 'Register the patient')}</h3>
        <dl className={requirementStyles.requirementsList}>
          <RequirementField label={t('givenName', 'First name')} value={patient.givenName} />
          <RequirementField label={t('familyName', 'Family name')} value={patient.familyName} />
          {patient.gender && (
            <RequirementField label={t('sex', 'Sex')} value={genders[patient.gender]} copyable={false} />
          )}
          {patient.birthdate && (
            <RequirementField
              label={t('dateOfBirth', 'Date of birth')}
              value={formatLongDate(patient.birthdate)}
              copyable={false}
            />
          )}
        </dl>
      </section>

      {visitType && (
        <section className={styles.step}>
          <h3>{t('startVisit', 'Start a visit')}</h3>
          <dl className={requirementStyles.requirementsList}>
            <RequirementField label={t('visitType', 'Visit type')} value={visitType} copyable={false} />
          </dl>
        </section>
      )}

      {observations.length > 0 && (
        <section className={styles.step}>
          <h3>{t('recordObservations', 'Record these observations')}</h3>
          <dl className={requirementStyles.requirementsList}>
            {observations.map(({ concept, value, answer }, index) => (
              <RequirementField
                key={index}
                label={localize(concept?.name)}
                value={answer ? localize(answer.name) : value}
                copyable={false}
              />
            ))}
          </dl>
        </section>
      )}

      {allergies.map(({ concept, severity, reactions = [] }, index) => (
        <section key={index} className={styles.step}>
          <h3>{t('recordAllergy', 'Record an allergy')}</h3>
          <dl className={requirementStyles.requirementsList}>
            <RequirementField label={t('allergen', 'Allergen')} value={localize(concept?.name)} />
            {reactions.map((reaction, reactionIndex) => (
              <RequirementField
                key={reactionIndex}
                label={t('reaction', 'Reaction')}
                value={localize(reaction.concept?.name)}
                copyable={false}
              />
            ))}
            {severity && (
              <RequirementField label={t('severity', 'Severity')} value={localize(severity.name)} copyable={false} />
            )}
          </dl>
        </section>
      ))}

      {conditions.map(({ concept, status }, index) => (
        <section key={index} className={styles.step}>
          <h3>{t('recordCondition', 'Record a condition')}</h3>
          <dl className={requirementStyles.requirementsList}>
            <RequirementField label={t('condition', 'Condition')} value={localize(concept?.name)} />
            {status && (
              <RequirementField
                label={t('clinicalStatus', 'Clinical status')}
                value={statuses[status]}
                copyable={false}
              />
            )}
          </dl>
        </section>
      ))}

      {!readOnly && (
        <Button
          kind="tertiary"
          size="md"
          href={`${window.spaBase}/patient-registration`}
          target="_blank"
          rel="noopener noreferrer"
          className={requirementStyles.toolLink}
        >
          {t('openPatientRegistration', 'Register the patient in a new tab')}
        </Button>
      )}

      {initialResponse?.patientUuid && (
        <ConfigurableLink to={`${window.spaBase}/patient/${initialResponse.patientUuid}/chart`}>
          {t('openCheckedPatient', 'Open the chart of the patient that was checked')}
        </ConfigurableLink>
      )}
    </>
  );
};

export default ClinicTask;
