import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { DocumentIcon, DownloadIcon, restBaseUrl, showSnackbar } from '@openmrs/esm-framework';
import { useMediaFile } from '../../../resources/media.resource';
import { downloadFile } from '../../../utils/download';
import { formatFileSize, getErrorMessage, getMediaUrl, isolate } from '../../../utils/helpers';
import styles from './lesson-content-block.scss';

interface FileBlockProps {
  uuid: string;
  /** Shown instead of the file name when given. */
  title?: string;
}

/** A file in a lesson, such as a PDF, that students open in a new tab or download. */
const FileBlock: React.FC<FileBlockProps> = ({ uuid, title }) => {
  const { t } = useTranslation();
  const { filename, size } = useMediaFile(uuid);
  const url = getMediaUrl({ uuid });
  const name = title || filename || t('file', 'File');

  const download = async () => {
    try {
      await downloadFile(`${restBaseUrl}/training/media/${uuid}?download=true`, filename ?? name);
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('fileNotDownloaded', '{{name}} could not be downloaded', {
          name: isolate(name),
          interpolation: { escapeValue: false },
        }),
        subtitle: getErrorMessage(t, error),
      });
    }
  };

  return (
    <div className={styles.fileBlock}>
      <span className={styles.fileIcon} aria-hidden="true">
        <DocumentIcon size={24} />
      </span>
      <p className={styles.fileDetails}>
        <span className={styles.fileName}>{name}</span>
        {size != null && <span className={styles.fileSize}>{formatFileSize(size)}</span>}
      </p>
      <Button
        kind="ghost"
        size="sm"
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t('openFileInNewTab', 'Open {{name}} in a new tab', {
          name,
          interpolation: { escapeValue: false },
        })}
      >
        {t('open', 'Open')}
      </Button>
      <Button
        kind="ghost"
        size="sm"
        onClick={download}
        renderIcon={(props) => <DownloadIcon size={16} {...props} />}
        aria-label={t('downloadFile', 'Download {{name}}', { name, interpolation: { escapeValue: false } })}
      >
        {t('download', 'Download')}
      </Button>
    </div>
  );
};

export default FileBlock;
