import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { showSnackbar } from '@openmrs/esm-framework';
import { InlineLoading } from '../../components';
import { enrollInCourse } from '../../resources/enrollment.resource';
import { getErrorMessage } from '../../utils/helpers';

interface EnrollButtonProps {
  courseUuid: string;
  /** Enrolls a course manager in an unpublished course, as a test that analytics leave out. */
  test?: boolean;
  onEnroll: () => void;
}

const EnrollButton: React.FC<EnrollButtonProps> = ({ courseUuid, test = false, onEnroll }) => {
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
        subtitle: getErrorMessage(t, error),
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
    <Button kind={test ? 'secondary' : 'primary'} onClick={handleEnroll}>
      {test ? t('tryOutCourse', 'Try out the course') : t('enrollInCourse', 'Enroll in course')}
    </Button>
  );
};

export default EnrollButton;
