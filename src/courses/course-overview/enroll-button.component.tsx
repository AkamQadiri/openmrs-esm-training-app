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
  /** Gets the course enrolled in, which is another revision when the user already took that one. */
  onEnroll: (courseUuid: string) => void;
}

const EnrollButton: React.FC<EnrollButtonProps> = ({ courseUuid, test = false, onEnroll }) => {
  const { t } = useTranslation();
  const [enrolling, setEnrolling] = useState(false);

  const handleEnroll = async () => {
    setEnrolling(true);
    try {
      const { data } = await enrollInCourse(courseUuid);
      onEnroll(data.course.uuid);
      if (data.course.uuid === courseUuid) {
        showSnackbar({
          title: t('enrolledSuccessfully', 'Enrolled successfully'),
          kind: 'success',
          isLowContrast: true,
        });
      } else {
        showSnackbar({
          title: t('enrolledInAnotherRevision', 'You are already enrolled in another revision of this course'),
          kind: 'info',
          isLowContrast: true,
        });
      }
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
