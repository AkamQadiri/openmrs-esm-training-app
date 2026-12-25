import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ConfigurableLink, formatDate, PrinterIcon, restBaseUrl, useConfig } from '@openmrs/esm-framework';
import { InlineNotification } from '../components';
import { type Config } from '../config-schema';
import { type CourseEnrollment } from '../types';
import { formatLongDate, formatPercentage, isolate, parseDueDate, toDateString } from '../utils/helpers';
import styles from './certificate.scss';

interface CertificateProps {
  course: { uuid: string; name: string };
  studentName: string;
  completion: Pick<CourseEnrollment, 'dateCompleted' | 'dateExpires' | 'score' | 'passed' | 'verificationCode'>;
  /** Marks the certificate as the preview that a manager gets of an unpublished course. */
  isPreview?: boolean;
}

/** A certificate that the student completed the course, which they can print or save as a PDF. */
const Certificate: React.FC<CertificateProps> = ({ course, studentName, completion, isPreview = false }) => {
  const { t } = useTranslation();
  const { certificateIssuer } = useConfig<Config>();
  const date = formatLongDate(completion.dateCompleted);
  const dateExpires = completion.dateExpires ? parseDueDate(completion.dateExpires) : null;
  // The names are the elements' own text, not values in the sentence, so that Trans never reads markup in them. Each
  // keeps the direction of its own script, so that "C++" stays "C++" on a right-to-left page.
  const components = {
    name: (
      <span className={styles.name} dir="auto">
        {studentName}
      </span>
    ),
    course: (
      <span className={styles.course} dir="auto">
        {course.name}
      </span>
    ),
  };

  return (
    <article className={styles.certificatePage}>
      <div className={styles.actions}>
        <ConfigurableLink to={`${window.spaBase}/training/courses/${course.uuid}`} className={styles.courseLink}>
          {course.name}
        </ConfigurableLink>
        <Button
          kind="primary"
          renderIcon={(props) => <PrinterIcon size={16} {...props} />}
          onClick={() => window.print()}
        >
          {t('print', 'Print')}
        </Button>
      </div>
      {isPreview && (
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
      {completion.dateExpires < toDateString(new Date()) && (
        <InlineNotification
          kind="warning"
          lowContrast
          hideCloseButton
          title={t('certificateHasExpired', 'This certificate has expired')}
        />
      )}
      <section className={styles.certificate} aria-labelledby="certificate-title">
        {/* In the certificate too, so that a printed preview cannot pass for one. */}
        {isPreview && (
          <p className={styles.testMark}>{t('testEnrollmentNotCertificate', 'Test enrollment, not a certificate')}</p>
        )}
        <h1 id="certificate-title">{t('certificateOfCompletion', 'Certificate of completion')}</h1>
        {/* One sentence, so that each language puts the student, the course and the date in its own order. */}
        <p>
          {completion.passed && completion.score != null ? (
            <Trans
              i18nKey="certifiesCompletionWithScore"
              defaults="This certifies that <name/> completed the training course <course/> on {{date}} with a score of {{score}}."
              values={{ date, score: formatPercentage(completion.score) }}
              components={components}
              tOptions={{ interpolation: { escapeValue: false } }}
            />
          ) : (
            <Trans
              i18nKey="certifiesCompletion"
              defaults="This certifies that <name/> completed the training course <course/> on {{date}}."
              values={{ date }}
              components={components}
              tOptions={{ interpolation: { escapeValue: false } }}
            />
          )}
        </p>
        {dateExpires && (
          <p>
            {t('certificateValidUntilDate', 'Valid until {{date}}', {
              date: formatDate(dateExpires, { time: false, noToday: true }),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        {certificateIssuer && (
          <p className={styles.issuer}>
            {t('issuedBy', 'Issued by {{issuer}}', {
              issuer: isolate(certificateIssuer),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        {completion.verificationCode && (
          <>
            <p className={styles.verificationCode}>
              {t('verificationCodeIs', 'Verification code: {{code}}', {
                code: isolate(completion.verificationCode),
                interpolation: { escapeValue: false },
              })}
            </p>
            {/* The whole address, which a printed certificate needs. The page that opens checks the code. */}
            <p className={styles.verificationHelp}>
              {t('anyoneCanVerifyAt', 'Anyone can check this certificate at {{url}}', {
                url: isolate(getVerificationUrl(completion.verificationCode)),
                interpolation: { escapeValue: false },
              })}
            </p>
          </>
        )}
      </section>
    </article>
  );
};

/** The address of the page on which anyone can check a certificate without signing in, with its code. */
function getVerificationUrl(code: string) {
  return `${window.location.origin}${window.openmrsBase}${restBaseUrl}/training/certificate?code=${encodeURIComponent(code)}`;
}

export default Certificate;
