import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonText } from '@carbon/react';
import { ArrowRightIcon, ErrorState, navigate } from '@openmrs/esm-framework';
import { CourseProgress, SectionCard } from '../components';
import { useCourseStructure } from '../resources/course.resource';
import { useEnrollment } from '../resources/enrollment.resource';
import { type CourseDetail } from '../types';
import { getModuleUrl, getResumeModule, isolate } from '../utils/helpers';
import styles from './continue-learning.scss';

/**
 * The courses in progress: those due first, the one due soonest (or overdue longest) first, then the others, the one
 * the student opened last (or enrolled in last, if they opened none) first.
 */
export function getCoursesInProgress(courseDetails: Array<CourseDetail>) {
  const lastActivity = (detail: CourseDetail) => detail.dateLastAccessed ?? detail.dateEnrolled;
  return courseDetails
    .filter((detail) => detail.dateCompleted == null)
    .sort((a, b) => {
      if (a.dateDue != null || b.dateDue != null) {
        return (a.dateDue ?? Infinity) - (b.dateDue ?? Infinity);
      }
      return lastActivity(b) - lastActivity(a);
    })
    .map((detail) => detail.courseUuid);
}

interface ContinueLearningProps {
  /** The courses in progress, the one to continue first. */
  courseUuids: Array<string>;
}

/**
 * The course the student worked on last, with a button back to where they left it. A course with nothing to continue
 * gives way to the next one, and without any course in progress it shows nothing.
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

  if (!courseUuid) {
    return null;
  }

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
  if (!enrollment || enrollment.dateCompleted != null || modules.length === 0) {
    return <ContinueLearning courseUuids={otherCourseUuids} />;
  }

  const resumeModule = getResumeModule(modules, enrollment, completedModuleUuids, startedModuleUuids);

  return (
    <SectionCard title={title} padded>
      <article className={styles.course}>
        <h5>{courseStructure.name}</h5>
        <p>
          {t('continueWith', 'Continue with {{module}}', {
            module: isolate(resumeModule.display),
            interpolation: { escapeValue: false },
          })}
        </p>
        <CourseProgress enrollment={enrollment} className={styles.progress} />
        <Button
          className={styles.continueButton}
          kind="primary"
          renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
          onClick={() => navigate({ to: getModuleUrl(courseUuid, resumeModule) })}
        >
          {t('continueCourse', 'Continue course')}
        </Button>
      </article>
    </SectionCard>
  );
};

export default ContinueLearning;
