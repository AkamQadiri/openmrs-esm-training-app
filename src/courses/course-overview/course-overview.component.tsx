import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import classNames from 'classnames';
import { Button, SkeletonText, Tag } from '@carbon/react';
import { ConfigurableLink, ErrorState, navigate, showSnackbar } from '@openmrs/esm-framework';
import {
  CourseNotFound,
  CourseProgress,
  CourseStatusTag,
  DurationDisplay,
  EnrollmentTags,
  ModuleStatusIcon,
  ModuleTypeTag,
  SectionCard,
} from '../../components';
import { useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { resetEnrollment, useEnrollment } from '../../resources/enrollment.resource';
import { useExerciseTypeLabels } from '../../utils/exercise-types';
import {
  canOpenModule,
  countsTowardScore,
  formatPercentage,
  getCourseActionLabel,
  getErrorMessage,
  getModuleUrl,
  getResumeModule,
  hasPartialEstimate,
  isNotFoundError,
  isOptional,
  isTryOutOfPublishedCourse,
} from '../../utils/helpers';
import { showConfirmModal } from '../../utils/confirm';
import { useTrainingAccess } from '../../utils/training-access';
import CourseManageActions from './course-manage-actions.component';
import EnrollButton from './enroll-button.component';
import styles from './course-overview.scss';

const CourseOverview: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams<{ courseUuid: string }>();
  const {
    courseStructure,
    isLoading: isLoadingCourse,
    error: courseError,
    mutate: mutateCourse,
  } = useCourseStructure(courseUuid);
  const {
    enrollment,
    completedModuleUuids,
    startedModuleUuids,
    mutate: mutateEnrollment,
    isLoading: isLoadingEnrollment,
    error: enrollmentError,
  } = useEnrollment(courseUuid);
  // Only a completed course can have feedback.
  const {
    feedback,
    isLoading: isLoadingFeedback,
    mutate: mutateFeedback,
  } = useCourseFeedback(enrollment?.dateCompleted ? enrollment.uuid : undefined);
  const error = courseError ?? enrollmentError;
  const exerciseTypeLabels = useExerciseTypeLabels();
  const { canManageCourses } = useTrainingAccess();
  // Enrolling replaces the button that had the focus, which then goes to the button that starts the course.
  const hasJustEnrolled = useRef(false);
  const focusAfterEnrolling = (button: HTMLButtonElement | null) => {
    if (button && hasJustEnrolled.current) {
      hasJustEnrolled.current = false;
      button.focus();
    }
  };

  if (isLoadingCourse || isLoadingEnrollment) {
    return (
      <article className={styles.overviewContainer} aria-busy="true">
        <SkeletonText heading />
        <SkeletonText paragraph lineCount={3} />
      </article>
    );
  }

  // Students get a 404 for an unpublished course they are not enrolled in.
  if (isNotFoundError(courseError)) {
    return <CourseNotFound />;
  }

  if (error) {
    return <ErrorState headerTitle={t('course', 'Course')} error={error} />;
  }

  if (!courseStructure) {
    return <CourseNotFound />;
  }

  const modules = courseStructure.modules;

  const isModuleLocked = (index: number) =>
    enrollment != null && !canOpenModule(modules, index, completedModuleUuids, startedModuleUuids);
  const hasLockedModules = modules.some((_, index) => isModuleLocked(index));

  // The module the button opens, which the list marks for a course in progress.
  const resumeModule = enrollment
    ? getResumeModule(modules, enrollment, completedModuleUuids, startedModuleUuids)
    : null;
  const upNextModule = enrollment?.dateCompleted == null ? resumeModule : null;

  // What the score counts and what passing takes, until the course is completed, and then the score it was completed
  // with.
  let scoringNote: string | null = null;
  if (enrollment?.dateCompleted) {
    if (enrollment.score != null) {
      scoringNote =
        enrollment.passMark != null
          ? t('yourScoreAndPassMark', 'Your score is {{score}}, and the pass mark was {{passMark}}.', {
              score: formatPercentage(enrollment.score),
              passMark: formatPercentage(enrollment.passMark),
            })
          : t('yourScore', 'Your score is {{score}}.', { score: formatPercentage(enrollment.score) });
    }
  } else if (modules.some((module) => countsTowardScore(modules, module))) {
    const hasRequired = modules.some((module) => module.required);
    if (courseStructure.passMark == null) {
      scoringNote = hasRequired
        ? t('firstAnswerToRequiredCounts', 'Your first answer to each required exercise counts toward your score.')
        : t('firstAnswerToEachCounts', 'Your first answer to each exercise counts toward your score.');
    } else {
      // Whole texts rather than sentences put together, since languages join sentences differently.
      const passMark = formatPercentage(courseStructure.passMark);
      scoringNote = hasRequired
        ? t(
            'passMarkAndFirstAnswerToRequiredCounts',
            'You need a score of {{passMark}} to pass. Your first answer to each required exercise counts toward your score.',
            { passMark },
          )
        : t(
            'passMarkAndFirstAnswerToEachCounts',
            'You need a score of {{passMark}} to pass. Your first answer to each exercise counts toward your score.',
            { passMark },
          );
    }
  }

  const handleContinueCourse = () => {
    navigate({ to: getModuleUrl(courseUuid, resumeModule) });
  };

  const handleStartOver = () =>
    showConfirmModal({
      title: t('startOverQuestion', 'Start the course over?'),
      explanation: t('startOverExplanation', 'Your progress and answers in this test enrollment are cleared.'),
      confirmLabel: t('startOver', 'Start over'),
      onConfirm: async () => {
        try {
          await resetEnrollment(enrollment.uuid);
          // The reset voids the feedback, which the completion page would otherwise show from the cache.
          await Promise.all([mutateEnrollment(), mutateFeedback()]);
        } catch (resetError) {
          showSnackbar({
            kind: 'error',
            title: t('courseNotReset', 'The course could not be reset'),
            subtitle: getErrorMessage(t, resetError),
          });
        }
      },
    });

  return (
    <article className={styles.overviewContainer}>
      <header className={styles.overviewHeader}>
        {/* The same order as on the course cards. */}
        <h1 dir="auto">{courseStructure.name}</h1>
        <p className={styles.description} dir="auto">
          {courseStructure.description}
        </p>
        <div className={styles.details}>
          {courseStructure.estimatedMinutes > 0 && (
            <DurationDisplay
              minutes={courseStructure.estimatedMinutes}
              partial={hasPartialEstimate(courseStructure.modules)}
            />
          )}
          <CourseStatusTag course={courseStructure} />
          {enrollment && <EnrollmentTags enrollment={enrollment} />}
        </div>
        {scoringNote && <p className={styles.scoringNote}>{scoringNote}</p>}
        <div className={styles.headerAction}>
          <CourseProgress enrollment={enrollment} />
          {enrollment && !isTryOutOfPublishedCourse(courseStructure, enrollment) ? (
            <Button
              ref={focusAfterEnrolling}
              kind="primary"
              onClick={handleContinueCourse}
              disabled={modules.length === 0}
            >
              {getCourseActionLabel(t, enrollment)}
            </Button>
          ) : (
            // A retired course cannot be enrolled in. Managers try out an unpublished one in a test enrollment, and
            // enroll in it for real once it is published.
            !courseStructure.retired &&
            (courseStructure.published || canManageCourses) && (
              <EnrollButton
                courseUuid={courseUuid}
                test={!courseStructure.published}
                onEnroll={() => {
                  hasJustEnrolled.current = true;
                  mutateEnrollment();
                }}
              />
            )
          )}
          {/* Resetting needs the privilege that made the test enrollment, which the user may have lost since, and is
              offered once there is progress to clear. */}
          {enrollment?.test && !courseStructure.published && canManageCourses && startedModuleUuids.size > 0 && (
            <Button kind="ghost" onClick={handleStartOver}>
              {t('startOver', 'Start over')}
            </Button>
          )}
          {enrollment?.dateCompleted && enrollment.passed !== false && (
            <Button
              kind="secondary"
              onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/certificate` })}
            >
              {t('viewCertificate', 'View certificate')}
            </Button>
          )}
          {enrollment?.dateCompleted && !isLoadingFeedback && !feedback && (
            <Button
              kind="tertiary"
              onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/complete` })}
            >
              {t('giveFeedback', 'Give feedback')}
            </Button>
          )}
          <CourseManageActions
            className={styles.manageActions}
            courseUuid={courseUuid}
            course={courseStructure}
            onChange={mutateCourse}
          />
        </div>
      </header>

      <SectionCard title={t('courseContent', 'Course content')}>
        {hasLockedModules && (
          <p className={styles.lockedNote}>
            {t('lockedModulesNote', 'Modules open once you finish the required modules before them.')}
          </p>
        )}
        <ol className={styles.moduleList}>
          {modules.map((module, index) => {
            const isCompleted = completedModuleUuids.has(module.uuid);
            const isStarted = startedModuleUuids.has(module.uuid);
            const isLocked = isModuleLocked(index);
            const isUpNext = module === upNextModule;

            return (
              <li
                key={module.uuid}
                className={classNames(styles.module, { [styles.locked]: isLocked, [styles.upNext]: isUpNext })}
              >
                <span className={styles.moduleNumber}>{index + 1}</span>
                {enrollment && !isLocked ? (
                  <ConfigurableLink to={getModuleUrl(courseUuid, module)} className={styles.moduleLink} dir="auto">
                    {module.display}
                  </ConfigurableLink>
                ) : (
                  <span className={styles.moduleName} dir="auto">
                    {module.display}
                  </span>
                )}
                <span className={styles.moduleDetails}>
                  {isUpNext && (
                    <Tag type="teal" size="sm">
                      {t('upNext', 'Up next')}
                    </Tag>
                  )}
                  <ModuleTypeTag moduleType={module.moduleType} className={styles.moduleType} />
                  {module.exercise && (
                    <Tag type="gray" size="sm">
                      {exerciseTypeLabels[module.exercise.exerciseType] ?? module.exercise.exerciseType}
                    </Tag>
                  )}
                  {isOptional(modules, module) && (
                    <Tag type="gray" size="sm">
                      {t('optional', 'Optional')}
                    </Tag>
                  )}
                </span>
                {module.lesson?.description && (
                  <p className={styles.moduleDescription} dir="auto">
                    {module.lesson.description}
                  </p>
                )}
                {(module.lesson ?? module.exercise)?.estimatedMinutes > 0 && (
                  <DurationDisplay
                    minutes={(module.lesson ?? module.exercise).estimatedMinutes}
                    className={styles.moduleDuration}
                  />
                )}
                <ModuleStatusIcon
                  isLocked={isLocked}
                  isCompleted={isCompleted}
                  isStarted={isStarted}
                  size={20}
                  className={styles.statusIcon}
                />
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </article>
  );
};

export default CourseOverview;
