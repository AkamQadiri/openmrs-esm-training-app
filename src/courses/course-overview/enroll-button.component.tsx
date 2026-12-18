import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, InlineLoading } from '@carbon/react';
import { showSnackbar } from '@openmrs/esm-framework';
import { enrollInCourse } from '../../resources/enrollment.resource';
import { getErrorMessage } from '../../utils/helpers';

interface EnrollButtonProps {
  courseUuid: string;
  onEnroll: () => void;
}

const EnrollButton: React.FC<EnrollButtonProps> = ({ courseUuid, onEnroll }) => {
  const { t } = useTranslation();
  const [enrolling, setEnrolling] = useState(false);

  const handleEnroll = async () => {
    setEnrolling(true);
    try {
      await enrollInCourse(courseUuid);
      onEnroll();
      showSnackbar({ title: t('enrolledSuccessfully', 'Enrolled successfully'), kind: 'success', isLowContrast: true });
    } catch (error) {
      showSnackbar({
        title: t('failedToEnroll', 'Failed to enroll in course'),
        subtitle: getErrorMessage(error, ''),
        kind: 'error',
      });
    } finally {
      setEnrolling(false);
    }
  };

  if (enrolling) {
    return <InlineLoading description={t('enrolling', 'Enrolling...')} />;
  }

  return (
    <Button kind="primary" onClick={handleEnroll}>
      {t('enrollInCourse', 'Enroll in course')}
    </Button>
  );
};

export default EnrollButton;
