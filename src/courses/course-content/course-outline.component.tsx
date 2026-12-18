import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { InProgress, Locked } from '@carbon/react/icons';
import { CheckmarkFilledIcon, ConfigurableLink } from '@openmrs/esm-framework';
import { CourseProgress, SectionCard } from '../../components';
import { type CourseEnrollment, type CourseModule } from '../../types';
import { canOpenModule, getModuleUrl } from '../../utils/helpers';
import styles from './course-outline.scss';

interface CourseOutlineProps {
  courseUuid: string;
  modules: Array<CourseModule>;
  /** The module being shown, which the outline marks. */
  currentModuleUuid: string | undefined;
  enrollment: CourseEnrollment;
  completedModuleUuids: Set<string>;
  startedModuleUuids: Set<string>;
  className?: string;
}

/** The modules of a course beside the one being shown, marking where the student is and which modules are open. */
const CourseOutline: React.FC<CourseOutlineProps> = ({
  courseUuid,
  modules,
  currentModuleUuid,
  enrollment,
  completedModuleUuids,
  startedModuleUuids,
  className,
}) => {
  const { t } = useTranslation();

  return (
    <aside className={className}>
      <SectionCard title={t('courseContent', 'Course content')}>
        <CourseProgress enrollment={enrollment} className={styles.progress} />
        <ol className={styles.moduleList}>
          {modules.map((module, index) => {
            const isCurrent = module.uuid === currentModuleUuid;
            const isLocked = !canOpenModule(modules, index, completedModuleUuids, startedModuleUuids);
            const name = module.moduleType === 'LESSON' ? module.lesson.name : module.exercise.name;

            return (
              <li
                key={module.uuid}
                className={classNames(styles.module, { [styles.current]: isCurrent, [styles.locked]: isLocked })}
              >
                <span className={styles.moduleNumber}>{index + 1}</span>
                {isLocked ? (
                  // A locked module is the current one when the student opened it directly and the server refused it.
                  <span className={styles.moduleName} aria-current={isCurrent ? 'page' : undefined}>
                    {name}
                  </span>
                ) : (
                  <ConfigurableLink
                    to={getModuleUrl(courseUuid, module)}
                    className={styles.moduleLink}
                    aria-current={isCurrent ? 'page' : undefined}
                  >
                    {name}
                  </ConfigurableLink>
                )}
                {/* Framework icons drop aria-label, so a wrapper names each icon. */}
                {isLocked ? (
                  <span role="img" aria-label={t('locked', 'Locked')} className={styles.lockedIcon}>
                    <Locked size={16} />
                  </span>
                ) : completedModuleUuids.has(module.uuid) ? (
                  <span role="img" aria-label={t('completed', 'Completed')} className={styles.completedIcon}>
                    <CheckmarkFilledIcon size={16} />
                  </span>
                ) : (
                  startedModuleUuids.has(module.uuid) && (
                    <span role="img" aria-label={t('inProgress', 'In progress')} className={styles.startedIcon}>
                      <InProgress size={16} />
                    </span>
                  )
                )}
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </aside>
  );
};

export default CourseOutline;
