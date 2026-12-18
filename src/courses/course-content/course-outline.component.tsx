import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { CourseProgress, ModuleStatusIcon, SectionCard } from '../../components';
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

            return (
              <li
                key={module.uuid}
                className={classNames(styles.module, { [styles.current]: isCurrent, [styles.locked]: isLocked })}
              >
                <span className={styles.moduleNumber}>{index + 1}</span>
                {isLocked ? (
                  // A locked module is the current one when the student opened it directly and the server refused it.
                  <span className={styles.moduleName} aria-current={isCurrent ? 'page' : undefined}>
                    {module.display}
                  </span>
                ) : (
                  <ConfigurableLink
                    to={getModuleUrl(courseUuid, module)}
                    className={styles.moduleLink}
                    aria-current={isCurrent ? 'page' : undefined}
                  >
                    {module.display}
                  </ConfigurableLink>
                )}
                <ModuleStatusIcon
                  isLocked={isLocked}
                  isCompleted={completedModuleUuids.has(module.uuid)}
                  isStarted={startedModuleUuids.has(module.uuid)}
                  size={16}
                />
              </li>
            );
          })}
        </ol>
      </SectionCard>
    </aside>
  );
};

export default CourseOutline;
