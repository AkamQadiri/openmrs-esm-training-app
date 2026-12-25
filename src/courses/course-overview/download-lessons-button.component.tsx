import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { DownloadIcon, showSnackbar } from '@openmrs/esm-framework';
import { type CourseStructure } from '../../types';
import { saveFile, toFileName } from '../../utils/download';
import { getErrorMessage } from '../../utils/helpers';
import { createLessonsPage } from './lessons-page';

interface DownloadLessonsButtonProps {
  courseUuid: string;
  course: CourseStructure;
}

/** Saves the course's lessons with their pictures as one web page, which students can read without a connection. */
const DownloadLessonsButton: React.FC<DownloadLessonsButtonProps> = ({ courseUuid, course }) => {
  const { t, i18n } = useTranslation();
  const [isDownloading, setIsDownloading] = useState(false);

  const download = async () => {
    setIsDownloading(true);
    try {
      const page = await createLessonsPage(t, i18n, courseUuid, course);
      saveFile(toFileName(course.name, 'html'), new Blob([page], { type: 'text/html;charset=utf-8' }));
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('lessonsNotDownloaded', 'The lessons could not be downloaded'),
        subtitle: getErrorMessage(t, error),
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Button
      kind="ghost"
      renderIcon={(props) => <DownloadIcon size={16} {...props} />}
      disabled={isDownloading}
      onClick={download}
    >
      {isDownloading ? t('downloading', 'Downloading...') : t('downloadLessons', 'Download lessons to read offline')}
    </Button>
  );
};

export default DownloadLessonsButton;
