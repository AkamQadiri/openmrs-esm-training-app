import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { userHasAccess, useSession } from '@openmrs/esm-framework';
import { PRIVILEGE_MANAGE_COURSES } from '../constants/privileges';
import { type Course } from '../types';

interface CourseTagsProps {
  course: Pick<Course, 'published' | 'version'>;
}

/** Whether a course is published, and its version, for those who manage courses. */
const CourseTags: React.FC<CourseTagsProps> = ({ course }) => {
  const { t } = useTranslation();
  const session = useSession();

  if (!userHasAccess(PRIVILEGE_MANAGE_COURSES, session?.user)) {
    return null;
  }

  return (
    <div>
      {course.published ? (
        <Tag type="green" size="sm">
          {t('published', 'Published')}
        </Tag>
      ) : (
        <Tag type="gray" size="sm">
          {t('unpublished', 'Unpublished')}
        </Tag>
      )}
      <Tag type="high-contrast" size="sm">
        {t('versionNumber', 'Version {{version}}', { version: course.version })}
      </Tag>
    </div>
  );
};

export default CourseTags;
