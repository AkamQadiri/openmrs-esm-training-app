import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router-dom';
import { Button, SkeletonText, Tag } from '@carbon/react';
import { ArrowRightIcon, ConfigurableLink, ErrorState, navigate } from '@openmrs/esm-framework';
import { CourseNotFound, InlineNotification, ModuleTypeTag } from '../../components';
import { useCourseStructure } from '../../resources/course.resource';
import { startModule, useEnrollment } from '../../resources/enrollment.resource';
import {
  canOpenModule,
  countsTowardScore,
  getErrorMessage,
  getModuleUrl,
  isNotFoundError,
  isolate,
  isOptional,
  isRefusal,
} from '../../utils/helpers';
import CourseNavigation from './course-navigation.component';
import CourseOutline from './course-outline.component';
import ExerciseViewer from './exercises/exercise-viewer.component';
import LessonViewer from './lessons/lesson-viewer.component';
import styles from './course-content.scss';

const CourseContent: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid, contentUuid, contentType } = useParams<{
    courseUuid: string;
    contentUuid: string;
    contentType: string;
  }>();
  const { courseStructure, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const {
    enrollment,
    completedModuleUuids,
    startedModuleUuids,
    mutate: mutateEnrollment,
    isLoading: isLoadingEnrollment,
    error: enrollmentError,
  } = useEnrollment(courseUuid);
  const isLoading = isLoadingCourse || isLoadingEnrollment;
  const error = courseError ?? enrollmentError;
  const isLesson = contentType.toUpperCase() === 'LESSON';
  // Why a module could not be opened: a refusal, such as a required module before it being incomplete, or a failure
  // such as a lost connection, which the student can retry.
  const [refusal, setRefusal] = useState<{ moduleUuid: string; message: string; canRetry: boolean } | null>(null);
  const [startAttempt, setStartAttempt] = useState(0);
  const viewerRef = useRef<HTMLElement>(null);
  const shownContentUuid = useRef(contentUuid);

  // Moving to another module moves the focus to its heading, which a screen reader then reads, as a new page would.
  useEffect(() => {
    if (shownContentUuid.current === contentUuid) {
      return;
    }
    shownContentUuid.current = contentUuid;
    const section = viewerRef.current;
    if (!section) {
      return;
    }
    const focusHeading = () => {
      const heading = section.querySelector('h1');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus();
      return heading != null;
    };
    if (focusHeading()) {
      return;
    }
    // The module's content may still be loading.
    const observer = new MutationObserver(() => focusHeading() && observer.disconnect());
    observer.observe(section, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [contentUuid]);

  const currentModule = courseStructure?.modules.find((module) =>
    isLesson ? module.lesson?.uuid === contentUuid : module.exercise?.uuid === contentUuid,
  );
  // An exercise asks about the lesson before it, which a student who answers wrong is offered to read again.
  const reviewModule =
    currentModule &&
    courseStructure.modules
      .slice(0, courseStructure.modules.indexOf(currentModule))
      .reverse()
      .find((module) => module.moduleType === 'LESSON');

  // A student who opens a locked module directly, such as from a bookmark, is sent to the module that holds it back.
  const modules = courseStructure?.modules ?? [];
  const currentIndex = currentModule ? modules.indexOf(currentModule) : -1;
  const blockingModule =
    currentModule && enrollment && !canOpenModule(modules, currentIndex, completedModuleUuids, startedModuleUuids)
      ? modules.slice(0, currentIndex).find((module) => module.required && !completedModuleUuids.has(module.uuid))
      : undefined;

  useEffect(() => {
    if (!enrollment?.uuid || !currentModule?.uuid || blockingModule) {
      return;
    }

    const moduleUuid = currentModule.uuid;
    // A late reply for a module the student already left must not change what the current one shows.
    let isCurrent = true;
    startModule(enrollment.uuid, moduleUuid).then(
      () => {
        if (isCurrent) {
          setRefusal(null);
        }
        mutateEnrollment();
      },
      (error) => {
        if (isCurrent) {
          setRefusal({ moduleUuid, message: getErrorMessage(t, error), canRetry: !isRefusal(error) });
        }
      },
    );
    return () => {
      isCurrent = false;
    };
    // Only a new module, or one that has just opened, is a new visit; refreshing the enrollment must not record another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enrollment?.uuid, currentModule?.uuid, blockingModule?.uuid, startAttempt]);

  if (isLoading) {
    return <SkeletonText paragraph lineCount={4} />;
  }

  if (isNotFoundError(courseError)) {
    return <CourseNotFound />;
  }

  if (error) {
    return <ErrorState headerTitle={t('course', 'Course')} error={error} />;
  }

  if (!enrollment) {
    return <Navigate to={`/courses/${courseUuid}`} replace />;
  }

  const outlineProps = {
    courseUuid,
    modules: courseStructure.modules,
    currentModuleUuid: currentModule?.uuid,
    enrollment,
    completedModuleUuids,
    startedModuleUuids,
  };

  return (
    <div className={styles.coursePageContainer}>
      <div className={styles.coursePage}>
        <div className={styles.contentColumn}>
          <section className={styles.viewerSection} ref={viewerRef}>
            <header className={styles.courseContext}>
              <ModuleTypeTag moduleType={isLesson ? 'LESSON' : 'EXERCISE'} />
              {currentModule && isOptional(courseStructure.modules, currentModule) && (
                <Tag type="gray" size="sm">
                  {t('optional', 'Optional')}
                </Tag>
              )}
              <ConfigurableLink
                to={`${window.spaBase}/training/courses/${courseUuid}`}
                className={styles.courseLink}
                dir="auto"
              >
                {courseStructure.name}
              </ConfigurableLink>
            </header>
            {!currentModule ? (
              <InlineNotification
                kind="error"
                title={isLesson ? t('lessonNotFound', 'Lesson not found') : t('exerciseNotFound', 'Exercise not found')}
                lowContrast
                hideCloseButton
              />
            ) : blockingModule ? (
              <div className={styles.locked}>
                <h1 dir="auto">{currentModule.display}</h1>
                <p>
                  {t('moduleLockedExplanation', 'This module opens once you finish {{module}}.', {
                    module: isolate(blockingModule.display),
                    interpolation: { escapeValue: false },
                  })}
                </p>
                <Button
                  kind="primary"
                  renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
                  onClick={() => navigate({ to: getModuleUrl(courseUuid, blockingModule) })}
                >
                  {t('openModule', 'Open {{module}}', {
                    module: isolate(blockingModule.display),
                    interpolation: { escapeValue: false },
                  })}
                </Button>
              </div>
            ) : refusal?.moduleUuid === currentModule.uuid ? (
              <>
                <InlineNotification
                  kind="error"
                  title={t('moduleNotOpened', 'This module could not be opened')}
                  subtitle={refusal.message}
                  lowContrast
                  hideCloseButton
                />
                {refusal.canRetry && (
                  <Button kind="primary" onClick={() => setStartAttempt((attempt) => attempt + 1)}>
                    {t('tryAgain', 'Try again')}
                  </Button>
                )}
              </>
            ) : isLesson ? (
              <LessonViewer lessonUuid={contentUuid} />
            ) : (
              <ExerciseViewer
                key={contentUuid}
                exerciseUuid={contentUuid}
                enrollment={enrollment}
                mutateEnrollment={mutateEnrollment}
                reviewLesson={
                  reviewModule && { name: reviewModule.display, url: getModuleUrl(courseUuid, reviewModule) }
                }
                // A completed course keeps the score it was completed with.
                countsTowardScore={
                  enrollment.dateCompleted == null && countsTowardScore(courseStructure.modules, currentModule)
                }
              />
            )}
          </section>

          <CourseNavigation
            courseUuid={courseUuid}
            currentModule={currentModule}
            modules={courseStructure.modules}
            enrollment={enrollment}
            completedModuleUuids={completedModuleUuids}
            isLocked={blockingModule != null}
            mutateEnrollment={mutateEnrollment}
          />

          <CourseOutline className={styles.collapsibleOutline} collapsible {...outlineProps} />
        </div>

        <CourseOutline className={styles.outline} {...outlineProps} />
      </div>
    </div>
  );
};

export default CourseContent;
