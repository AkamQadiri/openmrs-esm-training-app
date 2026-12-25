import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ModalBody, ModalFooter, ModalHeader, Stack, TextArea } from '@carbon/react';
import { getCoreTranslation, showSnackbar } from '@openmrs/esm-framework';
import { InlineLoading, InlineNotification } from '../components';
import { revokeCertificate } from '../resources/completion.resource';
import { type CourseCompletion } from '../types';
import { getErrorMessage, getPersonName, isolate, translateCharacterCounter } from '../utils/helpers';
import { useModalHeaderRef } from '../utils/modal';

interface RevokeCertificateModalProps {
  completion: CourseCompletion;
  onRevoke: () => void;
  /** Given by the framework's showModal. */
  close: () => void;
}

/** The longest reason the server saves. */
const maxReasonLength = 255;

/** Asks why a certificate is revoked, which the server requires, and revokes it. */
const RevokeCertificateModal: React.FC<RevokeCertificateModalProps> = ({ completion, onRevoke, close }) => {
  const { t } = useTranslation();
  const headerRef = useModalHeaderRef();
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRevoke = async () => {
    setIsSaving(true);
    setError(null);
    try {
      await revokeCertificate(completion.uuid, reason.trim());
      showSnackbar({ kind: 'success', isLowContrast: true, title: t('certificateRevoked', 'Certificate revoked') });
      onRevoke();
      close();
    } catch (revokeError) {
      setError(getErrorMessage(t, revokeError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <ModalHeader
        ref={headerRef}
        iconDescription={getCoreTranslation('close')}
        closeModal={close}
        title={t('revokeCertificateQuestion', 'Revoke the certificate of {{student}} for {{course}}?', {
          student: isolate(getPersonName(completion.user)),
          course: isolate(completion.course.display),
          interpolation: { escapeValue: false },
        })}
      />
      <ModalBody hasForm>
        <Stack gap={6}>
          {error && (
            <InlineNotification
              kind="error"
              lowContrast
              hideCloseButton
              title={t('certificateNotRevoked', 'The certificate could not be revoked')}
              subtitle={error}
            />
          )}
          <p>
            {t(
              'revokeCertificateExplanation',
              'Anyone who checks its code sees that it was revoked, but not why. The student can read the reason and take the course again. You can restore the certificate later.',
            )}
          </p>
          <TextArea
            id="revoke-reason"
            labelText={t('reason', 'Reason')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            maxCount={maxReasonLength}
            enableCounter
            translateWithId={translateCharacterCounter(t)}
            autoFocus
          />
        </Stack>
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={close}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button kind="danger" onClick={handleRevoke} disabled={!reason.trim() || isSaving}>
          {isSaving ? (
            <InlineLoading description={t('saving', 'Saving...')} />
          ) : (
            t('revokeCertificate', 'Revoke certificate')
          )}
        </Button>
      </ModalFooter>
    </>
  );
};

export default RevokeCertificateModal;
