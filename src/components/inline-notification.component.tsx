import React from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification as CarbonInlineNotification, type InlineNotificationProps } from '@carbon/react';
import { getCoreTranslation } from '@openmrs/esm-framework';

/**
 * Carbon's inline notification, with its icon and close button named in the user's language rather than in Carbon's
 * English, such as "error icon".
 */
const InlineNotification: React.FC<InlineNotificationProps> = (props) => {
  const { t } = useTranslation();
  const iconLabels: Record<NonNullable<InlineNotificationProps['kind']>, string> = {
    error: getCoreTranslation('error'),
    info: t('information', 'Information'),
    'info-square': t('information', 'Information'),
    success: t('success', 'Success'),
    warning: t('warning', 'Warning'),
    'warning-alt': t('warning', 'Warning'),
  };

  return (
    <CarbonInlineNotification
      statusIconDescription={iconLabels[props.kind ?? 'error']}
      aria-label={getCoreTranslation('close')}
      {...props}
    />
  );
};

export default InlineNotification;
