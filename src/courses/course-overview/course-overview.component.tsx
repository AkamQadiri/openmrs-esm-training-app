import React from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import classNames from 'classnames';
import { Button, InlineNotification, SkeletonText, Tag } from '@carbon/react';
import { InProgress, Locked } from '@carbon/react/icons';
import {
  CheckmarkFilledIcon,
  ConfigurableLink,
  DownloadIcon,
  PenIcon,
  ErrorState,
  navigate,
  userHasAccess,
  useSession,
} from '@openmrs/esm-framework';
import { CourseProgress, CourseTags, DurationDisplay, ModuleTypeTag, SectionCard } from '../../components';
import { PRIVILEGE_MANAGE_COURSES } from '../../constants/privileges';
import { getCourseArchiveUrl, useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { useExerciseTypeLabels } from '../../utils/exercise-types';
import { canOpenModule, getModuleUrl, getResumeModule } from '../../utils/helpers';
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

  if (error) {
    return <ErrorState headerTitle={t('course', 'Course')} error={error} />;
  }

  if (!courseStructure) {
    return (
      <InlineNotification kind="error" title={t('courseNotFound', 'Course not found')} lowContrast hideCloseButton />
    );
  }

  const modules = courseStructure.modules;

  const isModuleLocked = (index: number) =>
    enrollment != null && !canOpenModule(modules, index, completedModuleUuids, startedModuleUuids);
  const hasLockedModules = modules.some((_, index) => isModuleLocked(index));

  // The module the button opens, which the list marks for a course in progress.
  const resumeModule = enrollment
    ? getResumeModule(modules, enrollment, completedModuleUuids, startedModuleUuids)
    : null;
  const upNextModule = enrollment?.completedAt == null ? resumeModule : null;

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
          <CourseTags course={courseStructure} />
        </div>
        <div className={styles.headerAction}>
          <CourseProgress enrollment={enrollment} />
          {enrollment ? (
            <Button kind="primary" onClick={handleContinueCourse} disabled={modules.length === 0}>
              {enrollment.completedAt
                ? t('reviewCourse', 'Review course')
                : enrollment.progressPercentage > 0
                  ? t('continueCourse', 'Continue course')
                  : t('startCourse', 'Start course')}
            </Button>
          ) : (
            // A draft cannot be enrolled in, so its managers see only the buttons to edit and export it.
            courseStructure.published && <EnrollButton courseUuid={courseUuid} onEnroll={mutateEnrollment} />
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
            const isLesson = module.moduleType === 'LESSON';
            const name = isLesson ? module.lesson.name : module.exercise.name;

            return (
              <li
                key={module.uuid}
                className={classNames(styles.module, { [styles.locked]: isLocked, [styles.upNext]: isUpNext })}
              >
                <span className={styles.moduleNumber}>{index + 1}</span>
                {enrollment && !isLocked ? (
                  <ConfigurableLink to={getModuleUrl(courseUuid, module)} className={styles.moduleLink}>
                    {name}
                  </ConfigurableLink>
                ) : (
                  <span className={styles.moduleName}>{name}</span>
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
                {/* Framework icons drop aria-label, so a wrapper names each icon. */}
                {/* A completed module is locked again when a required module is added before it. The lock says
                    why its row has no link. */}
                {isLocked ? (
                  <span role="img" aria-label={t('locked', 'Locked')} className={styles.lockedIcon}>
                    <Locked size={20} />
                  </span>
                ) : isCompleted ? (
                  <span role="img" aria-label={t('completed', 'Completed')} className={styles.completedIcon}>
                    <CheckmarkFilledIcon size={20} />
                  </span>
                ) : (
                  isStarted && (
                    <span role="img" aria-label={t('inProgress', 'In progress')} className={styles.startedIcon}>
                      <InProgress size={20} />
                    </span>
                  )
                )}
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </article>
  );
};

export default CourseOverview;
