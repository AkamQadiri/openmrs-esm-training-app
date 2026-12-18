import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploaderButton } from '@carbon/react';
import { navigate, showSnackbar } from '@openmrs/esm-framework';
import { importCourse } from '../../resources/course.resource';
import { getErrorMessage } from '../../utils/helpers';

/** Imports a course archive and opens the course it creates, so that the manager can review it before publishing. */
const ImportCourseButton: React.FC = () => {
  const { t } = useTranslation();
  const [isImporting, setIsImporting] = useState(false);

  const handleChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setIsImporting(true);
    try {
      const { data } = await importCourse(file);
      showSnackbar({
        kind: 'success',
        title: t('courseImported', 'Course imported'),
        subtitle: t('courseImportedAsDraft', '{{name}} is a draft until you publish it.', {
          name: data.name,
          interpolation: { escapeValue: false },
        }),
      });
      navigate({ to: `${window.spaBase}/training/courses/${data.uuid}` });
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('courseImportFailed', 'The course could not be imported'),
        subtitle: getErrorMessage(error, t('unexpectedError', 'An unexpected error occurred')),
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
