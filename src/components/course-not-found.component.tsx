import React from 'react';
import { useTranslation } from 'react-i18next';
import InlineNotification from './inline-notification.component';

const CourseNotFound: React.FC = () => {
  const { t } = useTranslation();

  return (
    <InlineNotification
      kind="error"
      title={t('courseNotFound', 'Course not found')}
      subtitle={t('courseNotFoundReason', 'It does not exist, or it is not published.')}
      lowContrast
      hideCloseButton
    />
  );
};

export default CourseNotFound;
