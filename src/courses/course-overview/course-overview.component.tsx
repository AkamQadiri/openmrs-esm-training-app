import React from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import classNames from 'classnames';
import { Button, SkeletonText, Tag } from '@carbon/react';
import {
  ConfigurableLink,
  DownloadIcon,
  PenIcon,
  ErrorState,
  navigate,
  userHasAccess,
  useSession,
} from '@openmrs/esm-framework';
import {
  CourseNotFound,
  CourseProgress,
  CourseStatusTag,
  DurationDisplay,
  ModuleStatusIcon,
  ModuleTypeTag,
  SectionCard,
} from '../../components';
import { PRIVILEGE_MANAGE_COURSES } from '../../constants/privileges';
import { getCourseArchiveUrl, useCourseFeedback, useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { useExerciseTypeLabels } from '../../utils/exercise-types';
import {
  canOpenModule,
  getCourseActionLabel,
  getModuleUrl,
  getResumeModule,
  isNotFoundError,
} from '../../utils/helpers';
import EnrollButton from './enroll-button.component';
import styles from './course-overview.scss';

const CourseOverview: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams<{ courseUuid: string }>();
  const { courseStructure, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const {
    enrollment,
    completedModuleUuids,
    startedModuleUuids,
    mutate: mutateEnrollment,
    isLoading: isLoadingEnrollment,
    error: enrollmentError,
  } = useEnrollment(courseUuid);
  // Only a completed course can have feedback.
  const { feedback, isLoading: isLoadingFeedback } = useCourseFeedback(
    enrollment?.dateCompleted ? enrollment.uuid : undefined,
  );
  const error = courseError ?? enrollmentError;
  const canManageCourses = userHasAccess(PRIVILEGE_MANAGE_COURSES, useSession()?.user);
  const exerciseTypeLabels = useExerciseTypeLabels();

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

  const handleContinueCourse = () => {
    navigate({ to: getModuleUrl(courseUuid, resumeModule) });
  };

  return (
    <article className={styles.overviewContainer}>
      <header className={styles.overviewHeader}>
        {/* The same order as on the course cards. */}
        <h1>{courseStructure.name}</h1>
        <p className={styles.description}>{courseStructure.description}</p>
        <div className={styles.details}>
          {courseStructure.estimatedMinutes > 0 && <DurationDisplay minutes={courseStructure.estimatedMinutes} />}
          <CourseStatusTag course={courseStructure} />
        </div>
        <div className={styles.headerAction}>
          <CourseProgress enrollment={enrollment} />
          {enrollment ? (
            <Button kind="primary" onClick={handleContinueCourse} disabled={modules.length === 0}>
              {getCourseActionLabel(t, enrollment)}
            </Button>
          ) : (
            // An unpublished course cannot be enrolled in, so its managers see only the buttons to edit and export it.
            courseStructure.published && <EnrollButton courseUuid={courseUuid} onEnroll={mutateEnrollment} />
          )}
          {enrollment?.dateCompleted && !isLoadingFeedback && !feedback && (
            <Button
              kind="secondary"
              onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/feedback` })}
            >
              {t('giveFeedback', 'Give feedback')}
            </Button>
          )}
          {canManageCourses && (
            <Button
              kind="ghost"
              renderIcon={(props) => <PenIcon size={16} {...props} />}
              onClick={() => navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/edit` })}
            >
              {t('editCourse', 'Edit course')}
            </Button>
          )}
          {canManageCourses && (
            <Button
              kind="ghost"
              href={getCourseArchiveUrl(courseUuid)}
              renderIcon={(props) => <DownloadIcon size={16} {...props} />}
            >
              {t('exportCourse', 'Export course')}
            </Button>
          )}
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
            const isStarted = !isCompleted && startedModuleUuids.has(module.uuid);
            const isLocked = isModuleLocked(index);
            const isUpNext = module === upNextModule;

            return (
              <li
                key={module.uuid}
                className={classNames(styles.module, { [styles.locked]: isLocked, [styles.upNext]: isUpNext })}
              >
                <span className={styles.moduleNumber}>{index + 1}</span>
                {enrollment && !isLocked ? (
                  <ConfigurableLink to={getModuleUrl(courseUuid, module)} className={styles.moduleLink}>
                    {module.display}
                  </ConfigurableLink>
                ) : (
                  <span className={styles.moduleName}>{module.display}</span>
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
                  {!module.required && (
                    <Tag type="gray" size="sm">
                      {t('optional', 'Optional')}
                    </Tag>
                  )}
                </span>
                {module.lesson?.description && <p className={styles.moduleDescription}>{module.lesson.description}</p>}
                {module.lesson?.estimatedMinutes > 0 && (
                  <DurationDisplay minutes={module.lesson.estimatedMinutes} className={styles.moduleDuration} />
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
