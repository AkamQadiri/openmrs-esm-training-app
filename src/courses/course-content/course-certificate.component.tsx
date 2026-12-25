import React from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { SkeletonText } from '@carbon/react';
import { ErrorState, useSession } from '@openmrs/esm-framework';
import Certificate from '../../certificates/certificate.component';
import { InlineNotification } from '../../components';
import { useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { hasCertificate } from '../../utils/helpers';

/** The signed-in student's certificate of the course, or how to get it. */
const CourseCertificate: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams<{ courseUuid: string }>();
  const user = useSession()?.user;
  const { courseStructure: course, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const { enrollment, isLoading: isLoadingEnrollment, error: enrollmentError } = useEnrollment(courseUuid);

  if (isLoadingCourse || isLoadingEnrollment) {
    return <SkeletonText paragraph lineCount={4} />;
  }
  if (courseError || enrollmentError) {
    return (
      <ErrorState
        headerTitle={t('certificateOfCompletion', 'Certificate of completion')}
        error={courseError ?? enrollmentError}
      />
    );
  }
  if (hasCertificate(enrollment)) {
    return (
      <Certificate
        course={{ uuid: courseUuid, name: course.name }}
        studentName={user?.person?.display ?? user?.display}
        completion={enrollment}
        isPreview={enrollment.test}
      />
    );
  }

  let title = t('completeCourseForCertificate', 'Complete the course to get its certificate');
  if (enrollment?.revoked) {
    title = t('certificateWasRevoked', 'This certificate was revoked');
  } else if (enrollment?.passed === false) {
    title = t('passCourseForCertificate', 'Pass the course to get its certificate');
  }
  return <InlineNotification kind="info" title={title} lowContrast hideCloseButton />;
};

export default CourseCertificate;
