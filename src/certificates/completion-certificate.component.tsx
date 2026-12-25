import React from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { SkeletonText } from '@carbon/react';
import { ErrorState } from '@openmrs/esm-framework';
import { InlineNotification } from '../components';
import { useCompletion } from '../resources/completion.resource';
import { getPersonName } from '../utils/helpers';
import Certificate from './certificate.component';

/** The certificate of a completion, such as one from before the student took the course again. */
const CompletionCertificate: React.FC = () => {
  const { t } = useTranslation();
  const { completionUuid } = useParams<{ completionUuid: string }>();
  const { completion, isLoading, error } = useCompletion(completionUuid);

  if (isLoading) {
    return <SkeletonText paragraph lineCount={4} />;
  }
  if (error) {
    return <ErrorState headerTitle={t('certificateOfCompletion', 'Certificate of completion')} error={error} />;
  }
  if (completion.status === 'REVOKED' || completion.status === 'NOT_PASSED') {
    return (
      <InlineNotification
        kind="info"
        title={
          completion.status === 'REVOKED'
            ? t('certificateWasRevoked', 'This certificate was revoked')
            : t('passCourseForCertificate', 'Pass the course to get its certificate')
        }
        subtitle={completion.revokeReason}
        lowContrast
        hideCloseButton
      />
    );
  }
  return (
    <Certificate
      course={{ uuid: completion.course.uuid, name: completion.course.display }}
      studentName={getPersonName(completion.user)}
      completion={completion}
    />
  );
};

export default CompletionCertificate;
