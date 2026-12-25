import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonText } from '@carbon/react';
import { ArrowRightIcon, ErrorState, navigate } from '@openmrs/esm-framework';
import { CourseProgress, SectionCard } from '../components';
import { useCourseStructure } from '../resources/course.resource';
import { useEnrollment } from '../resources/enrollment.resource';
import { type CourseDetail } from '../types';
import {
  compareDueDates,
  formatOptionalDate,
  formatPercentage,
  getModuleUrl,
  getResumeModule,
  isolate,
  toDateString,
} from '../utils/helpers';
import styles from './continue-learning.scss';

/**
 * The courses in progress, without the test enrollments an author makes to try a draft: those due first, the one due
 * soonest (or overdue longest) first, then the others, the one the student opened last (or enrolled in last, if they
 * opened none) first. After them come the courses the student completed but has to take again, the one completed last
 * first: those below the pass mark, and those whose certificate was revoked, has expired or soon will.
 */
export function getCoursesToContinue(courseDetails: Array<CourseDetail>) {
  const lastActivity = (detail: CourseDetail) => detail.dateLastAccessed ?? detail.dateEnrolled;
  const realCourses = courseDetails.filter((detail) => !detail.test);
  const inProgress = realCourses
    .filter((detail) => detail.dateCompleted == null)
    .sort((a, b) => compareDueDates(a.dateDue, b.dateDue) || lastActivity(b) - lastActivity(a));
  const notPassed = realCourses
    .filter((detail) => detail.dateCompleted != null && (detail.passed === false || detail.canRetake))
    .sort((a, b) => b.dateCompleted - a.dateCompleted);
  return [...inProgress, ...notPassed].map((detail) => detail.courseUuid);
}

interface ContinueLearningProps {
  /** The courses in progress and those not passed, the one to continue first. */
  courseUuids: Array<string>;
}

/**
 * The course the student worked on last, with a button back to where they left it, or a course they did not pass, with
 * how to take it again. A course with nothing to continue gives way to the next one, and without any course it shows
 * nothing.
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
  const isNotPassed = enrollment?.dateCompleted != null && enrollment.passed === false;
  // The analytics may still list a course the student has just completed, or one a supervisor has just reset, and the
  // student may have gone on to a later revision.
  if (
    !enrollment ||
    (enrollment.dateCompleted != null && !isNotPassed && !enrollment.canRetake) ||
    modules.length === 0
  ) {
    return <ContinueLearning courseUuids={otherCourseUuids} />;
  }

  if (enrollment.dateCompleted != null) {
    return (
      <SectionCard title={title} padded>
        <article className={styles.course}>
          <h3 dir="auto">{courseStructure.name}</h3>
          {isNotPassed ? (
            <>
              <p>
                {t('belowPassMark', 'Your score is below the pass mark of {{passMark}}', {
                  passMark: formatPercentage(enrollment.passMark),
                })}
              </p>
              <p>
                {t(
                  'belowPassMarkHelp',
                  'You get a certificate once you pass. Ask your supervisor to reset the course so that you can take it again. The exercises ask the same questions.',
                )}
              </p>
            </>
          ) : (
            <p>
              {enrollment.revoked
                ? t('retakeAfterRevoked', 'Your certificate was revoked. Take the course again to get a new one.')
                : enrollment.dateExpires < toDateString(new Date())
                  ? t('retakeAfterExpiry', 'Your certificate has expired. Take the course again to get a new one.')
                  : t(
                      'retakeBeforeExpiry',
                      'Your certificate is valid until {{date}}. Take the course again to get a new one.',
                      { date: formatOptionalDate(enrollment.dateExpires), interpolation: { escapeValue: false } },
                    )}
            </p>
          )}
          <CourseProgress enrollment={enrollment} className={styles.progress} />
          <Button
            className={styles.continueButton}
            kind="secondary"
            renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
            onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}` })}
          >
            {t('viewCourse', 'View course')}
          </Button>
        </article>
      </SectionCard>
    );
  }

  const resumeModule = getResumeModule(modules, enrollment, completedModuleUuids, startedModuleUuids);
  // An assigned course the student has not opened yet is started, not continued.
  const isStarted = completedModuleUuids.size > 0 || startedModuleUuids.size > 0;

  return (
    <SectionCard title={title} padded>
      <article className={styles.course}>
        <h3 dir="auto">{courseStructure.name}</h3>
        <p>
          {isStarted
            ? t('continueWith', 'Continue with {{module}}', {
                module: isolate(resumeModule.display),
                interpolation: { escapeValue: false },
              })
            : t('startWith', 'Start with {{module}}', {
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
          {isStarted ? t('continueCourse', 'Continue course') : t('startCourse', 'Start course')}
        </Button>
      </article>
    </SectionCard>
  );
};

export default ContinueLearning;
