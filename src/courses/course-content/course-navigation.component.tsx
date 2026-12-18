import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowRightIcon, navigate, showSnackbar } from '@openmrs/esm-framework';
import { completeModule } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseModule, type CourseStructure } from '../../types';
import { getErrorMessage, getModuleUrl } from '../../utils/helpers';
import styles from './course-navigation.scss';

interface CourseNavigationProps {
  courseUuid: string;
  currentModule: CourseModule | undefined;
  courseStructure: CourseStructure;
  enrollment: CourseEnrollment;
  completedModuleUuids: Set<string>;
  mutateEnrollment: () => Promise<unknown>;
}

const CourseNavigation: React.FC<CourseNavigationProps> = ({
  courseUuid,
  currentModule,
  courseStructure,
  enrollment,
  completedModuleUuids,
  mutateEnrollment,
}) => {
  const { t } = useTranslation();
  const [isCompleting, setIsCompleting] = useState(false);

  const modules = courseStructure?.modules ?? [];
  const currentIndex = currentModule ? modules.indexOf(currentModule) : -1;
  const previousModule = currentIndex > 0 ? modules[currentIndex - 1] : null;
  const nextModule = currentIndex !== -1 ? modules[currentIndex + 1] : null;
  const isLastModule = currentIndex !== -1 && currentIndex === modules.length - 1;

  const mustCompleteFirst =
    currentModule?.moduleType === 'EXERCISE' && currentModule.required && !completedModuleUuids.has(currentModule.uuid);
  // As on the server, a course completes with its required modules, or with all of them when none is required.
  const countedModules = modules.some((module) => module.required)
    ? modules.filter((module) => module.required)
    : modules;
  const incompleteCountedModules = countedModules.filter(
    (module) => module !== currentModule && !completedModuleUuids.has(module.uuid),
  );

  const handleCompleteCourse = async () => {
    if (incompleteCountedModules.length > 0) {
      showSnackbar({
        title: t('courseNotComplete', 'Complete the remaining modules to finish the course'),
        subtitle: t('incompleteModules', 'Not completed: {{modules}}', {
          modules: incompleteCountedModules.map((module) => module.display).join(', '),
        }),
        kind: 'warning',
      });
      return;
    }

    setIsCompleting(true);
    try {
      await completeModule(enrollment.uuid, currentModule.uuid);
      await mutateEnrollment();
      navigate({ to: `${window.spaBase}/training/courses/${courseUuid}/feedback` });
    } catch (error) {
      showSnackbar({
        title: t('failedToCompleteCourse', 'Failed to complete the course'),
        subtitle: getErrorMessage(error, ''),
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
          disabled={mustCompleteFirst || isCompleting}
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
          disabled={!nextModule || mustCompleteFirst}
        >
          {t('nextModule', 'Next module')}
        </Button>
      )}
    </nav>
  );
};

export default CourseNavigation;
