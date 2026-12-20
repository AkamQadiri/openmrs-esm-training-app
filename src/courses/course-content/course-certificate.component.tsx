import React from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Button, InlineNotification, SkeletonText } from '@carbon/react';
import { ConfigurableLink, ErrorState, PrinterIcon, useConfig, useSession } from '@openmrs/esm-framework';
import { type Config } from '../../config-schema';
import { useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { formatLongDate, formatPercentage } from '../../utils/helpers';
import styles from './course-certificate.scss';

/** A certificate that the signed-in student completed the course, which they can print or save as a PDF. */
const CourseCertificate: React.FC = () => {
  const { t } = useTranslation();
  const { courseUuid } = useParams<{ courseUuid: string }>();
  const session = useSession();
  const { courseStructure: course, isLoading: isLoadingCourse, error: courseError } = useCourseStructure(courseUuid);
  const { enrollment, isLoading: isLoadingEnrollment, error: enrollmentError } = useEnrollment(courseUuid);
  const title = t('certificateOfCompletion', 'Certificate of completion');
  // Without a pass mark, passed is null and completing the course is enough.
  const { certificateIssuer } = useConfig<Config>();
  const hasCertificate = Boolean(enrollment?.dateCompleted) && enrollment.passed !== false;

  if (isLoadingCourse || isLoadingEnrollment) {
    return <SkeletonText paragraph lineCount={4} />;
  }
  if (courseError || enrollmentError) {
    return <ErrorState headerTitle={title} error={courseError ?? enrollmentError} />;
  }

  return (
    <article className={styles.certificatePage}>
      <div className={styles.actions}>
        <ConfigurableLink to={`${window.spaBase}/training/courses/${courseUuid}`} className={styles.courseLink}>
          {course?.name}
        </ConfigurableLink>
        {hasCertificate && (
          <Button
            kind="primary"
            renderIcon={(props) => <PrinterIcon size={16} {...props} />}
            onClick={() => window.print()}
          >
            {t('print', 'Print')}
          </Button>
        )}
      </div>
      {hasCertificate ? (
        <section className={styles.certificate} aria-labelledby="certificate-title">
          <h1 id="certificate-title">{title}</h1>
          <p>{t('certifiesThat', 'This certifies that')}</p>
          <p className={styles.name}>{session?.user?.person?.display ?? session?.user?.display}</p>
          <p>{t('completedTheCourse', 'completed the training course')}</p>
          <p className={styles.course}>{course?.name}</p>
          <p>
            {enrollment.passed && enrollment.score != null
              ? t('completedOnDateWithScore', 'on {{date}} with a score of {{score}}', {
                  date: formatLongDate(enrollment.dateCompleted),
                  score: formatPercentage(enrollment.score),
                  interpolation: { escapeValue: false },
                })
              : t('completedOnDate', 'on {{date}}', {
                  date: formatLongDate(enrollment.dateCompleted),
                  interpolation: { escapeValue: false },
                })}
          </p>
          {certificateIssuer && (
            <p className={styles.issuer}>
              {t('issuedBy', 'Issued by {{issuer}}', {
                issuer: certificateIssuer,
                interpolation: { escapeValue: false },
              })}
            </p>
          )}
        </section>
      ) : (
        <InlineNotification
          kind="info"
          title={
            enrollment?.passed === false
              ? t('passCourseForCertificate', 'Pass the course to get its certificate')
              : t('completeCourseForCertificate', 'Complete the course to get its certificate')
          }
          lowContrast
          hideCloseButton
        />
      )}
    </article>
  );
};

export default CourseCertificate;
