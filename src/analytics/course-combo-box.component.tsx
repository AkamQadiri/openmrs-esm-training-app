import React from 'react';
import { useTranslation } from 'react-i18next';
import { ComboBox } from '@carbon/react';
import { type Course } from '../types';
import { getCourseDetailLabel, getErrorMessage, toSearchText, translateListBox } from '../utils/helpers';
import panelStyles from './analytics-panel.scss';

interface CourseComboBoxProps {
  id: string;
  className?: string;
  titleText: string;
  placeholder?: string;
  courses: Array<Course>;
  /** Why the courses could not be loaded, if so. */
  error?: unknown;
  value: Course | null;
  onChange: (course: Course | null) => void;
}

/** Picks a course, from a list that typing narrows down. */
const CourseComboBox: React.FC<CourseComboBoxProps> = ({ courses, error, value, onChange, ...props }) => {
  const { t } = useTranslation();

  return (
    <ComboBox<Course>
      {...props}
      translateWithId={translateListBox(t)}
      items={courses}
      invalid={Boolean(error)}
      invalidText={error && getErrorMessage(t, error)}
      selectedItem={value}
      itemToString={(course) => course?.name ?? ''}
      itemToElement={(course) => (
        <span className={panelStyles.courseOption}>
          <span dir="auto">{course.name}</span>
          <span className={panelStyles.courseStatus}>{getCourseDetailLabel(t, course)}</span>
        </span>
      )}
      // The field holds the chosen course's name until the user types, and then the courses with a name in any
      // language that has the text are offered, as the catalog search finds them.
      shouldFilterItem={({ item, inputValue }) =>
        inputValue === value?.name ||
        [item.name, ...Object.values(item.names ?? {})].some((name) =>
          toSearchText(name).includes(toSearchText(inputValue ?? '')),
        )
      }
      onChange={({ selectedItem }) => onChange(selectedItem ?? null)}
    />
  );
};

export default CourseComboBox;
