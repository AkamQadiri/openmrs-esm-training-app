import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Layer, Search } from '@carbon/react';
import { ErrorState, useDebounce } from '@openmrs/esm-framework';
import CompletionHistory from '../certificates/completion-history.component';
import { InlineLoading, UserProgress } from '../components';
import { useStudentSearch, useUserAnalytics } from '../resources/analytics.resource';
import { type UserWithPerson } from '../types';
import { getNameWithUsername, isolate } from '../utils/helpers';
import StudentLink from './student-link.component';
import panelStyles from './analytics-panel.scss';
import styles from './user-analytics-panel.scss';

interface UserAnalyticsPanelProps {
  user: UserWithPerson | null;
  onSelectStudent: (user: UserWithPerson) => void;
}

/** The progress in every course of a student, found here or chosen in the students of a course. */
const UserAnalyticsPanel: React.FC<UserAnalyticsPanelProps> = ({ user, onSelectStudent }) => {
  const { t } = useTranslation();
  const { userAnalytics, isLoading, error, mutate } = useUserAnalytics(user?.uuid);
  // The student may be chosen on the other tab, which is hidden then, so the focus comes here.
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [user]);
  // With the username, which students can share a name without.
  const studentName = user?.person
    ? t('nameWithUsername', '{{name}} ({{username}})', {
        name: isolate(user.person.display),
        username: isolate(user.display),
        interpolation: { escapeValue: false },
      })
    : user?.display;

  let content: React.ReactNode;
  if (!user) {
    content = null;
  } else if (isLoading) {
    content = <InlineLoading description={t('loading', 'Loading...')} />;
  } else if (error) {
    content = <ErrorState headerTitle={t('userAnalytics', 'User analytics')} error={error} />;
  } else if (userAnalytics) {
    content = (
      <>
        <UserProgress userAnalytics={userAnalytics} student={{ name: studentName, onChange: () => mutate() }} />
        <CompletionHistory userUuid={user.uuid} />
      </>
    );
  }

  return (
    <div className={panelStyles.panel}>
      <StudentSearch onSelectStudent={onSelectStudent} />
      {user && (
        <h2 ref={headingRef} tabIndex={-1} className={styles.userName}>
          {t('analyticsFor', 'Analytics for {{name}}', {
            name: isolate(studentName),
            interpolation: { escapeValue: false },
          })}
        </h2>
      )}
      {content}
    </div>
  );
};

const StudentSearch: React.FC<{ onSelectStudent: (user: UserWithPerson) => void }> = ({ onSelectStudent }) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query);
  const { students, isLoading, error } = useStudentSearch(debouncedQuery);

  const choose = (student: UserWithPerson) => {
    setQuery('');
    onSelectStudent(student);
  };

  let results: React.ReactNode = null;
  if (!debouncedQuery.trim()) {
    results = null;
  } else if (isLoading) {
    results = <InlineLoading description={t('searching', 'Searching...')} />;
  } else if (error) {
    results = <ErrorState headerTitle={t('findStudent', 'Find a student')} error={error} />;
  } else if (students.length === 0) {
    results = <p className={styles.empty}>{t('noStudentsMatch', 'No students match the search')}</p>;
  } else {
    results = (
      <ul className={styles.results} aria-label={t('matchingStudents', 'Matching students')}>
        {students.map((student) => (
          <li key={student.uuid}>
            <StudentLink student={student} onSelect={choose} />{' '}
            <span className={styles.username}>{student.display}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className={styles.search}>
      {/* The layer gives the field the white background it needs on the gray page. */}
      <Layer>
        <Search
          closeButtonLabelText={t('clearSearchInput', 'Clear search input')}
          labelText={t('findStudent', 'Find a student')}
          placeholder={t('findStudentByNameOrUsername', 'Find a student by name or username')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </Layer>
      {results}
    </div>
  );
};

export default UserAnalyticsPanel;
