import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowRightIcon, navigate } from '@openmrs/esm-framework';
import { SectionCard } from '../components';
import styles from './continue-learning.scss';

/** Points a student who is enrolled in no course to the catalog, in the place of the course to continue. */
const StartLearning: React.FC = () => {
  const { t } = useTranslation();

  return (
    <SectionCard title={t('startLearning', 'Start learning')} padded>
      <article className={styles.course}>
        <h5>{t('noCoursesYet', 'You are not enrolled in a course yet')}</h5>
        <p>{t('browseCoursesExplanation', 'Find a course in the catalog and enroll in it.')}</p>
        <Button
          className={styles.continueButton}
          kind="primary"
          renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
          onClick={() => navigate({ to: `${window.spaBase}/training/courses` })}
        >
          {t('browseCourses', 'Browse courses')}
        </Button>
      </article>
    </SectionCard>
  );
};

export default StartLearning;
