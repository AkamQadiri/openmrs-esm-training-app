import React from 'react';
import { useTranslation } from 'react-i18next';
import { DataTableSkeleton } from '@carbon/react';
import { ConfigurableLink, EmptyCard, ErrorState } from '@openmrs/esm-framework';
import { DataTableWrapper, SectionCard } from '../components';
import { useUserCompletions } from '../resources/completion.resource';
import { formatOptionalDate, formatScore } from '../utils/helpers';
import CertificateStatus from './certificate-status.component';
import styles from './completion-history.scss';

interface CompletionHistoryProps {
  userUuid: string;
  /** Links the user's own completions to their certificates, rather than to the page that verifies them. */
  isOwn?: boolean;
}

/**
 * Every time the user completed a course, the newest first, with those from before a reset or a retake of the course,
 * and the state of each certificate.
 */
const CompletionHistory: React.FC<CompletionHistoryProps> = ({ userUuid, isOwn = false }) => {
  const { t } = useTranslation();
  const { completions, isLoading, error } = useUserCompletions(userUuid);
  const title = isOwn ? t('myCertificates', 'My certificates') : t('completionHistory', 'Completion history');

  if (isLoading) {
    return <DataTableSkeleton role="progressbar" showHeader={false} showToolbar={false} />;
  }
  if (error) {
    return <ErrorState headerTitle={title} error={error} />;
  }
  if (completions.length === 0) {
    // A student without a completed course sees on the same page what to do next.
    if (isOwn) {
      return null;
    }
    return <EmptyCard headerTitle={title} displayText={t('courseCompletions', 'course completions')} />;
  }

  const headers = [
    { key: 'course', header: t('course', 'Course') },
    { key: 'dateCompleted', header: t('completedDate', 'Completed date') },
    { key: 'score', header: t('score', 'Score') },
    { key: 'status', header: t('certificate', 'Certificate') },
    { key: 'dateExpires', header: t('validUntil', 'Valid until') },
    { key: 'verificationCode', header: t('verificationCode', 'Verification code') },
  ];
  const rows = completions.map((completion) => ({
    id: completion.uuid,
    course: <span dir="auto">{completion.course.display}</span>,
    dateCompleted: formatOptionalDate(completion.dateCompleted),
    score: formatScore(completion.score),
    status: (
      <span className={styles.status}>
        <CertificateStatus status={completion.status} />
        {completion.revokeReason && <span dir="auto">{completion.revokeReason}</span>}
      </span>
    ),
    dateExpires: formatOptionalDate(completion.dateExpires),
    verificationCode:
      isOwn && (completion.status === 'REVOKED' || completion.status === 'NOT_PASSED') ? (
        '-'
      ) : (
        <ConfigurableLink
          to={
            isOwn
              ? `${window.spaBase}/training/certificates/${completion.uuid}`
              : `${window.spaBase}/training/verify?${new URLSearchParams({ code: completion.verificationCode })}`
          }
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
