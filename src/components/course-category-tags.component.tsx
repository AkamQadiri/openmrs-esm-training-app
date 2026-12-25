import React from 'react';
import { Tag } from '@carbon/react';
import { type CourseCategory } from '../types';

/** What the course is about. */
const CourseCategoryTags: React.FC<{ categories: Array<CourseCategory> | undefined }> = ({ categories = [] }) => (
  <>
    {categories.map((category) => (
      <Tag key={category.uuid} type="blue" size="sm">
        {category.display}
      </Tag>
    ))}
  </>
);

export default CourseCategoryTags;
