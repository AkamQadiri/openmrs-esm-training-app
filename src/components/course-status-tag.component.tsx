import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { type Course } from '../types';
import { getCourseStatusLabel } from '../utils/helpers';
import { useTrainingAccess } from '../utils/training-access';

/** Whether a course is published, replaced or retired, and which revision it is, for those who manage courses. */
const CourseStatusTag: React.FC<{ course: Pick<Course, 'published' | 'retired' | 'revision' | 'superseded'> }> = ({
  course,
}) => {
  const { t } = useTranslation();
  const { canManageCourses } = useTrainingAccess();

  if (!canManageCourses) {
    return null;
  }

  return (
    <>
      <Tag type={course.retired || course.superseded ? 'warm-gray' : course.published ? 'green' : 'gray'} size="sm">
        {getCourseStatusLabel(t, course)}
      </Tag>
      {course.revision > 1 && (
        <Tag type="outline" size="sm">
          {t('revisionNumber', 'Revision {{number}}', { number: course.revision })}
        </Tag>
      )}
    </>
  );
};

export default CourseStatusTag;
