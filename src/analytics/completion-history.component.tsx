import React from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton } from '@carbon/react';
import { ConfigurableLink, EmptyCard, ErrorState } from '@openmrs/esm-framework';
import { DataTableWrapper, SectionCard } from '../components';
import { useUserCompletions } from '../resources/completion.resource';
import { formatOptionalDate, formatPassed, formatScore } from '../utils/helpers';

/** Every time the user completed a course, the newest first, with those from before a reset of the course. */
const CompletionHistory: React.FC<{ userUuid: string }> = ({ userUuid }) => {
  const { t } = useTranslation();
  const { completions, isLoading, error } = useUserCompletions(userUuid);
  const title = t('completionHistory', 'Completion history');

  if (isLoading) {
    return <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  }
  if (error) {
    return <ErrorState headerTitle={title} error={error} />;
  }
  if (completions.length === 0) {
    return <EmptyCard headerTitle={title} displayText={t('courseCompletions', 'course completions')} />;
  }

  const headers = [
    { key: 'course', header: t('course', 'Course') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
    { key: 'score', header: t('score', 'Score') },
    { key: 'passed', header: t('passed', 'Passed') },
    { key: 'verificationCode', header: t('verificationCode', 'Verification code') },
  ];
  const rows = completions.map((completion) => ({
    id: completion.uuid,
    course: <span dir="auto">{completion.course.display}</span>,
    dateCompleted: formatOptionalDate(completion.dateCompleted),
    score: formatScore(completion.score),
    passed: formatPassed(t, completion.passed) ?? '-',
    verificationCode: (
      <ConfigurableLink
        to={`${window.spaBase}/training/verify?${new URLSearchParams({ code: completion.verificationCode })}`}
      >
        {completion.verificationCode}
      </ConfigurableLink>
    ),
  }));

  return (
    <SectionCard title={title}>
      <DataTableWrapper ariaLabel={title} headers={headers} rows={rows} />
    </SectionCard>
  );
};

export default CompletionHistory;
