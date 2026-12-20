import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FileUploaderButton, InlineLoading, TextInput } from '@carbon/react';
import { showSnackbar } from '@openmrs/esm-framework';
import FileBlock from '../../courses/course-content/lessons/file-block.component';
import { getMediaUrl, getUploadErrorMessage } from '../../utils/helpers';
import { uploadMedia } from '../authoring.resource';
import styles from './lesson-editor.scss';

type MediaKind = 'image' | 'video' | 'audio' | 'file';

interface MediaFieldProps<P> {
  id: string;
  kind: MediaKind;
  properties: P;
  onChange: (properties: P) => void;
  onUploadingChange: (isUploading: boolean) => void;
  /** Says that the block needs a file. */
  invalidText?: string;
}

const acceptedTypes: Record<MediaKind, string[]> = {
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  video: ['video/mp4', 'video/webm'],
  audio: ['audio/mpeg', 'audio/webm', 'audio/mp4', 'audio/ogg'],
  file: ['application/pdf'],
};

/**
 * Shows the file of a media block, which is uploaded to the server or, except for a file block, linked by its address.
 */
function MediaField<P extends { uuid?: string; url?: string }>({
  id,
  kind,
  properties,
  onChange,
  onUploadingChange,
  invalidText,
}: MediaFieldProps<P>) {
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
      onChange({ ...texts, uuid: await uploadMedia(file) } as P);
    } catch (error) {
      showSnackbar({
        kind: 'error',
        title: t('fileNotUploaded', 'The file could not be uploaded'),
        subtitle: getUploadErrorMessage(t, error),
      });
    } finally {
      setIsUploading(false);
      onUploadingChange(false);
    }
  };

  return (
    <div className={styles.media}>
      {src && <MediaPreview kind={kind} src={src} uuid={uuid} />}
      <div className={styles.mediaSource}>
        {isUploading ? (
          <InlineLoading description={t('uploading', 'Uploading...')} />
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
        {kind === 'file' && invalidText && (
          <p className={styles.blockError} data-block-error>
            {invalidText}
          </p>
        )}
        {kind !== 'file' && (
          <TextInput
            id={`${id}-url`}
            labelText={t('orLinkToFile', 'Or link to a file')}
            helperText={t(
              'linkedFileHelper',
              "Students see it only if the server's Content Security Policy allows its site. The reference application allows only its own.",
            )}
            type="url"
            placeholder="https://"
            value={uuid ? '' : (url ?? '')}
            invalid={Boolean(invalidText)}
            invalidText={invalidText}
            onChange={(event) => onChange({ ...texts, ...(event.target.value && { url: event.target.value }) } as P)}
          />
        )}
      </div>
    </div>
  );
}

const MediaPreview: React.FC<{ kind: MediaKind; src: string; uuid?: string }> = ({ kind, src, uuid }) => {
  switch (kind) {
    case 'image':
      return <img className={styles.preview} src={src} alt="" />;
    case 'video':
      return <video className={styles.preview} src={src} controls />;
    case 'audio':
      return <audio className={styles.audioPreview} src={src} controls />;
    case 'file':
      return (
        <div className={styles.filePreview}>
          <FileBlock uuid={uuid} />
        </div>
      );
  }
};

export default MediaField;
