import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { type Course } from '../types';
import { useTrainingAccess } from '../utils/training-access';

/** Whether a course is published, for those who manage courses. */
const CourseStatusTag: React.FC<{ course: Pick<Course, 'published'> }> = ({ course }) => {
  const { t } = useTranslation();
  const { canManageCourses } = useTrainingAccess();

  if (!canManageCourses) {
    return null;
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
