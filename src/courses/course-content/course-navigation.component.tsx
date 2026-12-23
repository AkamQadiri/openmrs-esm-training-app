import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowRightIcon, navigate, showSnackbar } from '@openmrs/esm-framework';
import { InlineNotification } from '../../components';
import { completeModule } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule } from '../../types';
import { formatList, getErrorMessage, getModuleUrl, isolate } from '../../utils/helpers';
import styles from './course-navigation.scss';

interface CourseNavigationProps {
  courseUuid: string;
  currentModule: CourseModule | undefined;
  modules: CourseModule[];
  enrollment: CourseEnrollment;
  completedModuleUuids: Set<string>;
  /** Whether the current module is locked, which the page explains in its place. */
  isLocked: boolean;
  mutateEnrollment: () => Promise<unknown>;
}

const CourseNavigation: React.FC<CourseNavigationProps> = ({
  courseUuid,
  currentModule,
  modules,
  enrollment,
  completedModuleUuids,
  isLocked,
  mutateEnrollment,
}) => {
  const { t } = useTranslation();
  const [isCompleting, setIsCompleting] = useState(false);
  // The module whose Complete course button showed the modules left, so that the list goes once the student moves on.
  const [incompleteNoticeModuleUuid, setIncompleteNoticeModuleUuid] = useState<string | null>(null);

  const currentIndex = currentModule ? modules.indexOf(currentModule) : -1;
  const previousModule = currentIndex > 0 ? modules[currentIndex - 1] : null;
  const nextModule = currentIndex !== -1 ? modules[currentIndex + 1] : null;
  const isLastModule = currentIndex !== -1 && currentIndex === modules.length - 1;

  // As on the server, a course completes with its required modules, or with all of them when none is required.
  const countedModules = modules.some((module) => module.required)
    ? modules.filter((module) => module.required)
    : modules;
  // An exercise completes only once answered. A required one holds back the next module, and the last one, when it
  // counts, holds back completing the course.
  const mustCompleteFirst =
    !isLocked &&
    currentModule?.moduleType === 'EXERCISE' &&
    (currentModule.required || (isLastModule && countedModules.includes(currentModule))) &&
    !completedModuleUuids.has(currentModule.uuid);
  const incompleteCountedModules = countedModules.filter(
    (module) => module !== currentModule && !completedModuleUuids.has(module.uuid),
  );

  const handleCompleteCourse = async () => {
    if (incompleteCountedModules.length > 0) {
      setIncompleteNoticeModuleUuid(currentModule.uuid);
      return;
    }

    setIsCompleting(true);
    try {
      // An exercise completes once answered, and the server refuses to complete one that is not. Only an optional one
      // that does not count gets here unanswered, and the course is complete without it.
      if (currentModule.moduleType === 'LESSON' || completedModuleUuids.has(currentModule.uuid)) {
        await completeModule(enrollment.uuid, currentModule.uuid);
      }
      await mutateEnrollment();
      navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/complete` });
    } catch (error) {
      showSnackbar({
        title: t('failedToCompleteCourse', 'Failed to complete the course'),
        subtitle: getErrorMessage(t, error),
        kind: 'error',
      });
    } finally {
      setIsCompleting(false);
    }
  };

  return (
    <nav className={styles.navigationContainer} aria-label={t('moduleNavigation', 'Module navigation')}>
      <Button
        kind="secondary"
        size="md"
        className={styles.previous}
        onClick={() => navigate({ to: getModuleUrl(courseUuid, previousModule) })}
        disabled={!previousModule}
      >
        {t('previousModule', 'Previous module')}
      </Button>

      {currentModule && (
        <p className={styles.position}>
          {t('moduleOfTotal', 'Module {{current}} of {{total}}', {
            current: currentIndex + 1,
            total: modules.length,
          })}
        </p>
      )}

      {isLastModule ? (
        <Button
          kind="primary"
          size="md"
          className={styles.next}
          onClick={handleCompleteCourse}
          disabled={isLocked || mustCompleteFirst || isCompleting}
          aria-describedby={mustCompleteFirst ? 'next-module-reason' : undefined}
        >
          {t('completeCourse', 'Complete course')}
        </Button>
      ) : (
        <Button
          kind="primary"
          size="md"
          className={styles.next}
          renderIcon={(props) => <ArrowRightIcon size={16} {...props} />}
          onClick={() => navigate({ to: getModuleUrl(courseUuid, nextModule) })}
          disabled={!nextModule || isLocked || mustCompleteFirst}
          aria-describedby={mustCompleteFirst ? 'next-module-reason' : undefined}
        >
          {t('nextModule', 'Next module')}
        </Button>
      )}

      {mustCompleteFirst && (
        <p id="next-module-reason" className={styles.reason}>
          {t('finishExerciseToContinue', 'Finish this exercise to go on.')}
        </p>
      )}

      {/* Stays until dismissed, unlike a snackbar, so that the student can read the list and go to those modules. */}
      {incompleteNoticeModuleUuid === currentModule?.uuid && incompleteCountedModules.length > 0 && (
        <InlineNotification
          className={styles.notice}
          kind="warning"
          role="alert"
          lowContrast
          title={t('courseNotComplete', 'Complete the remaining modules to finish the course')}
          subtitle={t('incompleteModules', 'Not completed: {{modules}}', {
            modules: formatList(incompleteCountedModules.map((module) => isolate(module.display))),
            interpolation: { escapeValue: false },
          })}
          onClose={() => setIncompleteNoticeModuleUuid(null)}
        />
      )}
    </nav>
  );
};

export default CourseNavigation;
