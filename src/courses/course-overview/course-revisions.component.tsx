import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { InlineNotification, SectionCard } from '../../components';
import { useCourseRevisions } from '../../resources/course.resource';
import { getCourseStatusLabel, getErrorMessage } from '../../utils/helpers';
import styles from './course-revisions.scss';

/**
 * The revisions of a course that has more than one, for those who manage courses. The catalog leaves out those that a
 * later one replaced, which their students still finish.
 */
const CourseRevisions: React.FC<{ courseUuid: string }> = ({ courseUuid }) => {
  const { t } = useTranslation();
  const { revisions, error } = useCourseRevisions(courseUuid);

  if (error) {
    return (
      <InlineNotification
        kind="error"
        lowContrast
        hideCloseButton
        title={t('revisionsNotLoaded', 'The revisions of the course could not be loaded')}
        subtitle={getErrorMessage(t, error)}
      />
    );
  }
  if (revisions.length < 2) {
    return null;
  }
  return (
    <SectionCard title={t('revisions', 'Revisions')}>
      <ul>
        {revisions.map((revision) => {
          const label = t('revisionNumber', 'Revision {{number}}', { number: revision.revision });
          return (
            <li key={revision.uuid} className={styles.revision}>
              {revision.uuid === courseUuid ? (
                <span aria-current="page">{label}</span>
              ) : (
                <ConfigurableLink to={`${window.spaBase}/training/courses/${revision.uuid}`} className={styles.link}>
                  {label}
                </ConfigurableLink>
              )}
              <Tag type="gray" size="sm">
                {getCourseStatusLabel(t, revision)}
              </Tag>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
};

export default CourseRevisions;
