import React from 'react';
import { Link } from '@carbon/react';
import { type CourseStudent, type UserWithPerson } from '../types';
import styles from './student-link.scss';

interface StudentLinkProps {
  student: CourseStudent['user'];
  onSelect: (student: UserWithPerson) => void;
}

/** A student's name that shows the student's analytics when chosen. */
const StudentLink: React.FC<StudentLinkProps> = ({ student, onSelect }) => (
  <Link as="button" type="button" className={styles.studentLink} onClick={() => onSelect(student)}>
    {student.person.display}
  </Link>
);

export default StudentLink;
