import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Button, Layer, TextInput } from '@carbon/react';
import { ErrorState, PageHeader, showSnackbar } from '@openmrs/esm-framework';
import CertificateStatus from '../certificates/certificate-status.component';
import {
  AnalyticsPictogram,
  InlineLoading,
  InlineNotification,
  PageTitle,
  StatisticsGrid,
  StatisticTile,
} from '../components';
import { restoreCertificate, useCompletionByCode } from '../resources/completion.resource';
import { type CourseCompletion } from '../types';
import {
  formatOptionalDate,
  formatPercentage,
  formatScore,
  getErrorMessage,
  getPersonName,
  isolate,
} from '../utils/helpers';
import { openModal } from '../utils/modal';
import { useTrainingAccess } from '../utils/training-access';
import styles from './verify-certificate.scss';

/**
 * Finds the completion record behind a certificate by the verification code printed on it, which the address can give
 * as `?code=`, so that an analyst or manager can check that a certificate is genuine, and a manager can revoke it.
 */
const VerifyCertificate: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const code = toCode(searchParams.get('code') ?? '');
  const [typedCode, setTypedCode] = useState(code);
  // Back and Forward change the code in the address, which the field follows.
  const [shownCode, setShownCode] = useState(code);
  if (code !== shownCode) {
    setShownCode(code);
    setTypedCode(code);
  }
  const { completion, isLoading, error, mutate } = useCompletionByCode(code);
  const title = t('verifyCertificate', 'Verify a certificate');

  // What the search found, said by screen readers when it shows, since the result appears away from the field.
  let announcement = '';
  if (code && !isLoading) {
    if (error) {
      announcement = t('codeNotChecked', 'The code could not be checked');
    } else if (!completion) {
      announcement = t('noCertificateWithCode', 'No certificate with this code');
    } else {
      const names = {
        student: isolate(completion.user.person?.display ?? completion.user.display),
        course: isolate(completion.course.display),
        interpolation: { escapeValue: false },
      };
      // A student who completed a course below its pass mark has a completion record but no certificate.
      announcement = {
        VALID: t('certificateFoundFor', 'Certificate found: {{student}}, {{course}}', names),
        EXPIRED: t('expiredCertificateFoundFor', 'Expired certificate found: {{student}}, {{course}}', names),
        REVOKED: t('revokedCertificateFoundFor', 'Revoked certificate found: {{student}}, {{course}}', names),
        NOT_PASSED: t(
          'completionRecordFoundFor',
          'Completion record found, not passed: {{student}}, {{course}}',
          names,
        ),
      }[completion.status];
    }
  }

  let result: React.ReactNode;
  if (!code) {
    result = null;
  } else if (isLoading) {
    result = <InlineLoading description={t('searching', 'Searching...')} />;
  } else if (error) {
    result = <ErrorState headerTitle={title} error={error} />;
  } else if (!completion) {
    result = (
      <InlineNotification
        kind="warning"
        title={t('noCertificateWithCode', 'No certificate with this code')}
        lowContrast
        hideCloseButton
      />
    );
  } else {
    result = (
      // The names in a row of their own, where they have the room that the numbers do not need.
      <section
        className={styles.result}
        aria-label={
          completion.passed === false
            ? t('completionRecordFound', 'Completion record found, not passed')
            : t('certificateFound', 'Certificate found')
        }
      >
        <StatisticsGrid>
          {/* The username under the name, which students can share. */}
          <StatisticTile
            label={t('student', 'Student')}
            value={<span dir="auto">{completion.user.person?.display ?? completion.user.display}</span>}
            detail={completion.user.person ? completion.user.display : undefined}
          />
          <StatisticTile label={t('course', 'Course')} value={<span dir="auto">{completion.course.display}</span>} />
        </StatisticsGrid>
        <StatisticsGrid>
          <StatisticTile
            label={t('completedDate', 'Completed date')}
            value={formatOptionalDate(completion.dateCompleted)}
          />
          <StatisticTile
            label={t('score', 'Score')}
            value={formatScore(completion.score)}
            detail={
              completion.passMark != null
                ? t('passMarkDetail', 'Pass mark {{passMark}}', { passMark: formatPercentage(completion.passMark) })
                : undefined
            }
          />
          <StatisticTile
            label={t('certificate', 'Certificate')}
            value={<CertificateStatus status={completion.status} />}
            detail={completion.revokeReason ?? undefined}
          />
          {completion.dateExpires && (
            <StatisticTile label={t('validUntil', 'Valid until')} value={formatOptionalDate(completion.dateExpires)} />
          )}
        </StatisticsGrid>
        <CertificateActions completion={completion} onChange={() => mutate()} />
      </section>
    );
  }

  return (
    <div className={styles.page}>
      <PageHeader title={<PageTitle>{title}</PageTitle>} illustration={<AnalyticsPictogram />} />
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          setSearchParams(toCode(typedCode) ? { code: toCode(typedCode) } : {});
        }}
      >
        {/* The layer gives the field the white background it needs on the gray page. */}
        <Layer className={styles.code}>
          <TextInput
            id="verification-code"
            labelText={t('verificationCode', 'Verification code')}
            helperText={t('verificationCodeHelper', 'The code printed on the certificate.')}
            value={typedCode}
            onChange={(event) => setTypedCode(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
        </Layer>
        {/* As tall as the field beside it. */}
        <Button type="submit" kind="primary" size="md">
          {t('verify', 'Verify')}
        </Button>
      </form>
      <p role="status" className="cds--visually-hidden">
        {announcement}
      </p>
      {result}
    </div>
  );
};

/** Revokes a certificate or restores a revoked one, for those who manage courses. */
const CertificateActions: React.FC<{ completion: CourseCompletion; onChange: () => void }> = ({
  completion,
  onChange,
}) => {
  const { t } = useTranslation();
  const { canManageCourses } = useTrainingAccess();
  const [isRestoring, setIsRestoring] = useState(false);

  const restore = async () => {
    setIsRestoring(true);
    try {
      await restoreCertificate(completion.uuid);
      showSnackbar({ kind: 'success', isLowContrast: true, title: t('certificateRestored', 'Certificate restored') });
      onChange();
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('certificateNotRestored', 'The certificate could not be restored'),
        subtitle: getErrorMessage(t, error),
      });
    } finally {
      setIsRestoring(false);
    }
  };

  if (!canManageCourses || completion.status === 'NOT_PASSED') {
    return null;
  }
  return completion.status === 'REVOKED' ? (
    <Button className={styles.action} kind="tertiary" size="md" onClick={restore} disabled={isRestoring}>
      {t('restoreCertificate', 'Restore certificate')}
    </Button>
  ) : (
    <Button
      className={styles.action}
      kind="danger--tertiary"
      size="md"
      onClick={() => openModal('training-revoke-certificate-modal', { size: 'sm', completion, onRevoke: onChange })}
    >
      {t('revokeCertificate', 'Revoke certificate')}
    </Button>
  );
};

/**
 * The code without the spaces or dashes that a code copied or read aloud in groups can have, or the invisible direction
 * marks that the certificate prints around it and a copy can take along. The server ignores them too.
 */
function toCode(text: string) {
  return text.replace(/[\s\p{Pd}\p{Cf}]/gu, '');
}

export default VerifyCertificate;
