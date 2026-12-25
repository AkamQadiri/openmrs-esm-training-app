import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tag } from '@carbon/react';
import { type CertificateStatus as Status } from '../types';

/** Whether a completion has a valid certificate, or why not. */
const CertificateStatus: React.FC<{ status: Status }> = ({ status }) => {
  const { t } = useTranslation();
  const labels: Record<Status, string> = {
    VALID: t('certificateValid', 'Valid'),
    EXPIRED: t('certificateExpired', 'Expired'),
    REVOKED: t('certificateRevokedStatus', 'Revoked'),
    NOT_PASSED: t('notPassed', 'Not passed'),
  };
  return (
    <Tag type={status === 'VALID' ? 'green' : 'red'} size="sm">
      {labels[status]}
    </Tag>
  );
};

export default CertificateStatus;
