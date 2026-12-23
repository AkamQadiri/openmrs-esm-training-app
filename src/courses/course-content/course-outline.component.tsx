import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionItem } from '@carbon/react';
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
  /** Whether the student's first answer to each exercise was right, by exercise uuid. */
  firstTryResults: Map<string, boolean>;
  /** Folds the outline away until the student opens it, for a page too narrow to show it beside the module. */
  collapsible?: boolean;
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
  firstTryResults,
  collapsible = false,
  className,
}) => {
  const { t } = useTranslation();
  const title = t('courseContent', 'Course content');

  const outline = (
    <>
      <CourseProgress enrollment={enrollment} className={styles.progress} />
      <ol>
        {modules.map((module, index) => {
          const isCurrent = module.uuid === currentModuleUuid;
          const isLocked = !canOpenModule(modules, index, completedModuleUuids, startedModuleUuids);
          const isRightFirstTime = module.exercise && firstTryResults.get(module.exercise.uuid);

          return (
            <li
              key={module.uuid}
              className={classNames(styles.module, { [styles.current]: isCurrent, [styles.locked]: isLocked })}
            >
              <span className={styles.moduleNumber}>{index + 1}</span>
              {isLocked ? (
                // A locked module is the current one when the student opened it directly.
                <span className={styles.moduleName} aria-current={isCurrent ? 'page' : undefined} dir="auto">
                  {module.display}
                </span>
              ) : (
                <ConfigurableLink
                  to={getModuleUrl(courseUuid, module)}
                  className={styles.moduleLink}
                  aria-current={isCurrent ? 'page' : undefined}
                  dir="auto"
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
              {isRightFirstTime != null && (
                <span className={styles.firstTry}>
                  {isRightFirstTime
                    ? t('rightOnFirstTry', 'Right on the first try')
                    : t('wrongOnFirstTry', 'Wrong on the first try')}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );

  return (
    <aside className={className} aria-label={title}>
      {collapsible ? (
        <Accordion className={styles.accordion}>
          <AccordionItem title={title}>{outline}</AccordionItem>
        </Accordion>
      ) : (
        <SectionCard title={title}>{outline}</SectionCard>
      )}
    </aside>
  );
};

export default CourseOutline;
