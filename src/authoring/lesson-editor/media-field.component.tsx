import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploaderButton, InlineLoading, TextInput } from '@carbon/react';
import { showSnackbar } from '@openmrs/esm-framework';
import { type MediaProperties } from '../../types';
import { getErrorMessage, getMediaUrl } from '../../utils/helpers';
import { uploadMedia } from '../authoring.resource';
import styles from './lesson-editor.scss';

interface MediaFieldProps {
  id: string;
  kind: 'image' | 'video';
  properties: MediaProperties;
  onChange: (properties: MediaProperties) => void;
  onUploadingChange: (isUploading: boolean) => void;
}

const acceptedTypes = {
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  video: ['video/mp4', 'video/webm'],
};

/** Shows the file of an image or video block, which is either uploaded to the server or linked by its address. */
const MediaField: React.FC<MediaFieldProps> = ({ id, kind, properties, onChange, onUploadingChange }) => {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const { uuid, url, ...texts } = properties;
  const src = getMediaUrl(properties);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setIsUploading(true);
    onUploadingChange(true);
    try {
      onChange({ ...texts, uuid: await uploadMedia(file) });
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('fileNotUploaded', 'The file could not be uploaded'),
        subtitle: getErrorMessage(error, t('unknownError', 'An unknown error occurred')),
      });
    } finally {
      setIsUploading(false);
      onUploadingChange(false);
    }
  };

  return (
    <div className={styles.media}>
      {src &&
        (kind === 'image' ? (
          <img className={styles.preview} src={src} alt="" />
        ) : (
          <video className={styles.preview} src={src} controls />
        ))}
      <div className={styles.mediaSource}>
        {isUploading ? (
          <InlineLoading description={t('uploading', 'Uploading') + '...'} />
        ) : (
          <FileUploaderButton
            buttonKind="tertiary"
            size="md"
            labelText={uuid ? t('replaceFile', 'Replace file') : t('uploadFile', 'Upload file')}
            accept={acceptedTypes[kind]}
            disableLabelChanges
            onChange={handleUpload}
          />
        )}
        <TextInput
          id={`${id}-url`}
          labelText={t('orLinkToFile', 'Or link to a file')}
          type="url"
          placeholder="https://"
          value={uuid ? '' : (url ?? '')}
          onChange={(event) => onChange({ ...texts, ...(event.target.value && { url: event.target.value }) })}
        />
      </div>
    </div>
  );
};

export default MediaField;
