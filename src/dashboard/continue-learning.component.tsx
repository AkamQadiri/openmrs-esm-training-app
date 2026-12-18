import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonText } from '@carbon/react';
import { ArrowRightIcon, ErrorState, navigate } from '@openmrs/esm-framework';
import { CourseProgress, SectionCard } from '../components';
import { useCourseStructure } from '../resources/course.resource';
import { useEnrollment } from '../resources/enrollment.resource';
import { getModuleUrl, getResumeModule } from '../utils/helpers';
import styles from './continue-learning.scss';

interface ContinueLearningProps {
  /** The courses in progress, the one to continue first. */
  courseUuids: Array<string>;
}

/**
 * The course the student worked on last, with a button back to where they left it. A course with nothing to continue
 * gives way to the next one.
 */
const ContinueLearning: React.FC<ContinueLearningProps> = ({ courseUuids }) => {
  const { t } = useTranslation();
  const [courseUuid, ...otherCourseUuids] = courseUuids;
  const { courseStructure, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const {
    enrollment,
    completedModuleUuids,
    startedModuleUuids,
    isLoading: isLoadingEnrollment,
    error: enrollmentError,
  } = useEnrollment(courseUuid);
  const title = t('continueLearning', 'Continue learning');

  if (isLoadingCourse || isLoadingEnrollment) {
    return (
      <SectionCard title={title} padded>
        <SkeletonText paragraph lineCount={2} />
      </SectionCard>
    );
  }

  if (courseError || enrollmentError) {
    return <ErrorState headerTitle={title} error={courseError ?? enrollmentError} />;
  }

  const modules = courseStructure?.modules ?? [];
  // The analytics may still list a course the student has just completed.
  if (!enrollment || enrollment.completedAt != null || modules.length === 0) {
    return otherCourseUuids.length > 0 ? <ContinueLearning courseUuids={otherCourseUuids} /> : null;
  }

  const resumeModule = getResumeModule(modules, enrollment, completedModuleUuids, startedModuleUuids);
  const moduleName = resumeModule.moduleType === 'LESSON' ? resumeModule.lesson?.name : resumeModule.exercise?.name;

  return (
    <SectionCard title={title} padded>
      <div className={styles.course}>
        <div className={styles.courseText}>
          <h5>{courseStructure.name}</h5>
          <p>
            {t('continueWith', 'Continue with {{module}}', {
              module: moduleName,
              interpolation: { escapeValue: false },
            })}
          </p>
          <CourseProgress enrollment={enrollment} className={styles.progress} />
        </div>
        <Button
          kind="primary"
          renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
          onClick={() => navigate({ to: getModuleUrl(courseUuid, resumeModule) })}
        >
          {t('continueCourse', 'Continue course')}
        </Button>
      </div>
    </SectionCard>
  );
};

export default ContinueLearning;
