import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowRightIcon, navigate } from '@openmrs/esm-framework';
import { SectionCard } from '../components';
import styles from './continue-learning.scss';

interface StartLearningProps {
  /** Whether the student completed and passed every course they are enrolled in, rather than being enrolled in none. */
  allCompleted?: boolean;
}

/** Points a student who has no course in progress to the catalog, in the place of the course to continue. */
const StartLearning: React.FC<StartLearningProps> = ({ allCompleted = false }) => {
  const { t } = useTranslation();

  return (
    <SectionCard title={t('startLearning', 'Start learning')} padded>
      <div className={styles.course}>
        <h3>
          {allCompleted
            ? t('allCoursesCompleted', 'You have completed all your courses')
            : t('noCoursesYet', 'You are not enrolled in a course yet')}
        </h3>
        <p>
          {allCompleted
            ? t('findAnotherCourse', 'Find another course in the catalog.')
            : t('browseCoursesExplanation', 'Find a course in the catalog and enroll in it.')}
        </p>
        <Button
          className={styles.continueButton}
          kind="primary"
          renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
          onClick={() => navigate({ to: `${window.spaBase}/training/courses` })}
        >
          {t('browseCourses', 'Browse courses')}
        </Button>
      </div>
    </SectionCard>
  );
};

export default StartLearning;
