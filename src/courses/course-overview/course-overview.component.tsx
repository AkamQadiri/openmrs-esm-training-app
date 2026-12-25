import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import classNames from 'classnames';
import { Button, SkeletonText, Tag } from '@carbon/react';
import { ConfigurableLink, ErrorState, navigate, showSnackbar } from '@openmrs/esm-framework';
import {
  CourseCategoryTags,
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
import { resetEnrollment, retakeCourse, useEnrollment } from '../../resources/enrollment.resource';
import { type CourseStructure } from '../../types';
import { useExerciseTypeLabels } from '../../utils/exercise-types';
import {
  canOpenModule,
  countsTowardScore,
  formatPercentage,
  getCourseActionLabel,
  getErrorMessage,
  getModuleUrl,
  getResumeModule,
  getLocalizedText,
  hasCertificate,
  hasPartialEstimate,
  isNotFoundError,
  isOpen,
  isOptional,
  isTryOutOfPublishedCourse,
} from '../../utils/helpers';
import { showConfirmModal } from '../../utils/confirm';
import { useTrainingAccess } from '../../utils/training-access';
import CourseManageActions from './course-manage-actions.component';
import CourseRevisions from './course-revisions.component';
import DownloadLessonsButton from './download-lessons-button.component';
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

  // The student may be enrolled in another revision of the course than the one shown.
  const showEnrollment = async (enrolledCourseUuid: string) => {
    if (enrolledCourseUuid !== courseUuid) {
      navigate({ to: `${window.spaBase}/training/courses/${enrolledCourseUuid}` });
      return;
    }
    await Promise.all([mutateEnrollment(), mutateFeedback()]);
  };

  const handleRetake = () =>
    showConfirmModal({
      title: t('retakeQuestion', 'Take the course again?'),
      explanation: t(
        'retakeExplanation',
        'You start from the first module, and the exercises ask the same questions unless the course has changed since. Your result stays on record, and a certificate that is still valid stays valid until it expires.',
      ),
      confirmLabel: t('retakeCourse', 'Take the course again'),
      isDanger: false,
      onConfirm: async () => {
        try {
          const { data } = await retakeCourse(enrollment.uuid);
          await showEnrollment(data.course.uuid);
        } catch (retakeError) {
          showSnackbar({
            kind: 'error',
            title: t('retakeNotStarted', 'The course could not be started again'),
            subtitle: getErrorMessage(t, retakeError),
          });
        }
      },
    });

  const handleStartOver = () =>
    showConfirmModal({
      title: t('startOverQuestion', 'Start the course over?'),
      explanation: t('startOverExplanation', 'Your progress and answers in this test enrollment are cleared.'),
      confirmLabel: t('startOver', 'Start over'),
      onConfirm: async () => {
        try {
          await resetEnrollment(enrollment.uuid);
          // Also the feedback, which the reset voids and the completion page would otherwise show from the cache.
          await showEnrollment(courseUuid);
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
          <CourseCategoryTags categories={courseStructure.categories} />
          <CourseStatusTag course={courseStructure} />
          {enrollment && <EnrollmentTags enrollment={enrollment} />}
        </div>
        {scoringNote && <p className={styles.scoringNote}>{scoringNote}</p>}
        <div className={styles.headerAction}>
          <CourseProgress enrollment={enrollment} />
          {enrollment?.canRetake && (
            <Button kind="primary" onClick={handleRetake}>
              {t('retakeCourse', 'Take the course again')}
            </Button>
          )}
          {enrollment && !isTryOutOfPublishedCourse(courseStructure, enrollment) ? (
            <Button
              ref={focusAfterEnrolling}
              kind={enrollment.canRetake ? 'secondary' : 'primary'}
              onClick={handleContinueCourse}
              disabled={modules.length === 0}
            >
              {getCourseActionLabel(t, enrollment)}
            </Button>
          ) : (
            // A retired course or an earlier revision cannot be enrolled in. Managers try out an unpublished one in a
            // test enrollment, and enroll in it for real once it is published.
            (isOpen(courseStructure) ||
              (canManageCourses && !courseStructure.published && !courseStructure.retired)) && (
              <EnrollButton
                courseUuid={courseUuid}
                test={!courseStructure.published}
                onEnroll={(enrolledCourseUuid) => {
                  hasJustEnrolled.current = enrolledCourseUuid === courseUuid;
                  showEnrollment(enrolledCourseUuid);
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
          {hasCertificate(enrollment) && (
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
          {enrollment && modules.some((module) => module.lesson) && (
            <DownloadLessonsButton courseUuid={courseUuid} course={courseStructure} />
          )}
          <CourseManageActions
            className={styles.manageActions}
            courseUuid={courseUuid}
            course={courseStructure}
            onChange={mutateCourse}
          />
        </div>
      </header>

      <AboutCourse course={courseStructure} />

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

      {canManageCourses && <CourseRevisions courseUuid={courseUuid} />}
    </article>
  );
};

/** What the course teaches and who it is for, when its author says so. */
const AboutCourse: React.FC<{ course: CourseStructure }> = ({ course }) => {
  const { t, i18n } = useTranslation();
  const objectives = getLocalizedText(i18n.language, course.objectives)
    .split('\n')
    .map((objective) => objective.trim())
    .filter(Boolean);
  const audience = getLocalizedText(i18n.language, course.audience);

  if (objectives.length === 0 && !audience) {
    return null;
  }

  return (
    <SectionCard title={t('aboutThisCourse', 'About this course')} padded>
      <dl className={styles.about}>
        {objectives.length > 0 && (
          <>
            <dt>{t('objectives', 'Learning objectives')}</dt>
            <dd>
              <ul className={styles.objectives}>
                {objectives.map((objective) => (
                  <li key={objective} dir="auto">
                    {objective}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        {audience && (
          <>
            <dt>{t('audience', 'Who it is for')}</dt>
            <dd dir="auto">{audience}</dd>
          </>
        )}
      </dl>
    </SectionCard>
  );
};

export default CourseOverview;
