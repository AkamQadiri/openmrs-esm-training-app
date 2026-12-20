import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { type Course } from '../types';
import { useTrainingAccess } from '../utils/training-access';

/** Whether a course is published or retired, for those who manage courses. */
const CourseStatusTag: React.FC<{ course: Pick<Course, 'published' | 'retired'> }> = ({ course }) => {
  const { t } = useTranslation();
  const { canManageCourses } = useTrainingAccess();

  if (!canManageCourses) {
    return null;
  }

  if (course.retired) {
    return (
      <Tag type="warm-gray" size="sm">
        {t('retired', 'Retired')}
      </Tag>
    );
  }

  return course.published ? (
    <Tag type="green" size="sm">
      {t('published', 'Published')}
    </Tag>
  ) : (
    <Tag type="gray" size="sm">
      {t('unpublished', 'Unpublished')}
    </Tag>
  );
};

export default CourseStatusTag;
