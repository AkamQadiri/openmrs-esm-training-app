import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import { Button, SkeletonText } from '@carbon/react';
import { ConfigurableLink, ErrorState, PrinterIcon, useConfig, useSession } from '@openmrs/esm-framework';
import { InlineNotification } from '../../components';
import { type Config } from '../../config-schema';
import { useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { formatLongDate, formatPercentage, isolate } from '../../utils/helpers';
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
  const date = hasCertificate ? formatLongDate(enrollment.dateCompleted) : '';
  // The names are the elements' own text, not values in the sentence, so that Trans never reads markup in them. Each
  // keeps the direction of its own script, so that "C++" stays "C++" on a right-to-left page.
  const certificateComponents = {
    name: (
      <span className={styles.name} dir="auto">
        {session?.user?.person?.display ?? session?.user?.display}
      </span>
    ),
    course: (
      <span className={styles.course} dir="auto">
        {course?.name}
      </span>
    ),
  };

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
      {hasCertificate && enrollment.test && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title={t('testEnrollmentNotCertificate', 'Test enrollment, not a certificate')}
          subtitle={t(
            'testCertificateExplanation',
            'This preview shows how the certificate of the course looks. A test enrollment gets no certificate.',
          )}
        />
      )}
      {hasCertificate ? (
        <section className={styles.certificate} aria-labelledby="certificate-title">
          {/* In the certificate too, so that a printed preview cannot pass for one. */}
          {enrollment.test && (
            <p className={styles.testMark}>{t('testEnrollmentNotCertificate', 'Test enrollment, not a certificate')}</p>
          )}
          <h1 id="certificate-title">{title}</h1>
          {/* One sentence, so that each language puts the student, the course and the date in its own order. */}
          <p>
            {enrollment.passed && enrollment.score != null ? (
              <Trans
                i18nKey="certifiesCompletionWithScore"
                defaults="This certifies that <name/> completed the training course <course/> on {{date}} with a score of {{score}}."
                values={{ date, score: formatPercentage(enrollment.score) }}
                components={certificateComponents}
                tOptions={{ interpolation: { escapeValue: false } }}
              />
            ) : (
              <Trans
                i18nKey="certifiesCompletion"
                defaults="This certifies that <name/> completed the training course <course/> on {{date}}."
                values={{ date }}
                components={certificateComponents}
                tOptions={{ interpolation: { escapeValue: false } }}
              />
            )}
          </p>
          {certificateIssuer && (
            <p className={styles.issuer}>
              {t('issuedBy', 'Issued by {{issuer}}', {
                issuer: isolate(certificateIssuer),
                interpolation: { escapeValue: false },
              })}
            </p>
          )}
          {enrollment.verificationCode && (
            <>
              <p className={styles.verificationCode}>
                {t('verificationCodeIs', 'Verification code: {{code}}', {
                  code: isolate(enrollment.verificationCode),
                  interpolation: { escapeValue: false },
                })}
              </p>
              {/* The whole address, which a printed certificate needs. The page that opens checks the code. */}
              <p className={styles.verificationHelp}>
                {t('verifyCertificateAt', 'Training managers and analysts can verify this certificate at {{url}}', {
                  url: isolate(getVerificationUrl(enrollment.verificationCode)),
                  interpolation: { escapeValue: false },
                })}
              </p>
            </>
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

/** The address of the page that verifies a certificate, with its code. */
function getVerificationUrl(code: string) {
  return `${window.location.origin}${window.spaBase}/training/verify?code=${encodeURIComponent(code)}`;
}

export default CourseCertificate;
