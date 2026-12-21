import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploaderButton } from '@carbon/react';
import { navigate, showSnackbar } from '@openmrs/esm-framework';
import { importCourse } from '../../resources/course.resource';
import { showConfirmModal } from '../../utils/confirm';
import { getResponseStatus, getUploadErrorMessage, isolate } from '../../utils/helpers';

/**
 * Imports a course archive and opens the course it creates, so that the manager can review it before publishing. A
 * course the server already has, such as an earlier version, can be imported as a copy.
 */
const ImportCourseButton: React.FC = () => {
  const { t } = useTranslation();
  const [isImporting, setIsImporting] = useState(false);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      importFile(file, false);
    }
  };

  const importFile = async (file: File, asCopy: boolean) => {
    setIsImporting(true);
    try {
      const { data } = await importCourse(file, asCopy);
      showSnackbar({
        kind: 'success',
        title: t('courseImported', 'Course imported'),
        subtitle: t('courseImportedUnpublished', '{{name}} stays unpublished until you publish it.', {
          name: isolate(data.name),
          interpolation: { escapeValue: false },
        }),
      });
      navigate({ to: `${window.spaBase}/training/courses/${data.uuid}` });
    } catch (error) {
      if (!asCopy && getResponseStatus(error) === 409) {
        showConfirmModal({
          title: t('importAsCopyQuestion', 'Import {{file}} as a copy?', {
            file: isolate(file.name),
            interpolation: { escapeValue: false },
          }),
          explanation: t(
            'importAsCopyExplanation',
            'This course, or part of it, is already on the server, probably from an earlier import. A copy is a separate course, so students keep their progress in the earlier one, which you can retire once the copy is published.',
          ),
          confirmLabel: t('importAsCopy', 'Import as copy'),
          isDanger: false,
          onConfirm: () => importFile(file, true),
        });
        return;
      }
      showSnackbar({
        kind: 'error',
        title: t('courseImportFailed', 'The course could not be imported'),
        subtitle: getUploadErrorMessage(t, error),
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <FileUploaderButton
      buttonKind="tertiary"
      size="lg"
      labelText={t('importCourse', 'Import course')}
      accept={['.zip', '.json']}
      disableLabelChanges
      disabled={isImporting}
      onChange={handleChange}
    />
  );
};

export default ImportCourseButton;
