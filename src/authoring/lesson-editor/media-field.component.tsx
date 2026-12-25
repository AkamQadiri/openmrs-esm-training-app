import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, FileUploaderButton, TextInput } from '@carbon/react';
import { showSnackbar } from '@openmrs/esm-framework';
import { InlineLoading } from '../../components';
import FileBlock from '../../courses/course-content/lessons/file-block.component';
import { type LocalizedMedia, type MediaSource } from '../../types';
import { useContentLanguage, useLanguageName } from '../../utils/content-language';
import { getMediaUrl, getUploadErrorMessage, isExternalUrl, isWebAddress } from '../../utils/helpers';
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

/** Whether the media has a file, and each language that it names has one too: an uploaded file, or a web address. */
export function hasMedia({ languages, ...source }: LocalizedMedia): boolean {
  return [source, ...Object.values(languages ?? {})].every(({ uuid, url }) => Boolean(uuid) || isWebAddress(url));
}

/**
 * Shows the file of a media block, which is uploaded to the server or, except for a file block, linked by its address.
 * In another language than English, it edits the file that students see instead in that language.
 */
function MediaField<P extends LocalizedMedia>({
  id,
  kind,
  properties,
  onChange,
  onUploadingChange,
  invalidText,
}: MediaFieldProps<P>) {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const language = useContentLanguage();
  const languageName = useLanguageName();
  const isTranslation = language !== 'en';
  const source: MediaSource = (isTranslation ? properties.languages?.[language] : properties) ?? {};
  const { uuid, url } = source;
  const hasOwnFile = Boolean(uuid || url);
  // Without a file of its own, a language shows the English one.
  const shownSource = hasOwnFile ? source : properties;
  const src = getMediaUrl(shownSource);
  // Saving refuses any other link, so the author learns why while typing it.
  const linkError =
    !uuid && url && !isWebAddress(url)
      ? t('linkMustBeWebAddress', 'A link starts with http:// or https://.')
      : undefined;

  const changeSource = (changed: MediaSource) => {
    if (!isTranslation) {
      const { uuid, url, ...rest } = properties;
      onChange({ ...rest, ...changed } as P);
      return;
    }
    const { [language]: _, ...others } = properties.languages ?? {};
    const languages = changed.uuid || changed.url ? { ...others, [language]: changed } : others;
    onChange({ ...properties, languages: Object.keys(languages).length > 0 ? languages : undefined });
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setIsUploading(true);
    onUploadingChange(true);
    try {
      changeSource({ uuid: await uploadMedia(file) });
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
      {/* Keyed by the address, so that a new file gets another chance to load. */}
      {src && <MediaPreview key={src} kind={kind} src={src} uuid={shownSource.uuid} />}
      <div className={styles.mediaSource}>
        {isTranslation && src && !hasOwnFile && (
          <p className={styles.helperText}>
            {t('mediaForLanguage', 'Students see this file in {{language}} too, unless you give another one here.', {
              language: languageName(language),
              interpolation: { escapeValue: false },
            })}
          </p>
        )}
        {isTranslation && hasOwnFile && (
          <Button kind="ghost" size="sm" onClick={() => changeSource({})}>
            {t('useEnglishFile', 'Use the English file')}
          </Button>
        )}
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
            // A web address reads left to right, also in a right-to-left language.
            dir="ltr"
            placeholder="https://"
            value={uuid ? '' : (url ?? '')}
            invalid={Boolean(linkError ?? invalidText)}
            invalidText={linkError ?? invalidText}
            warn={!linkError && !uuid && Boolean(url) && isExternalUrl(url)}
            warnText={t(
              'externalFileWarning',
              'This file is on another site, so the Content Security Policy may keep students from seeing it. Upload the file instead if you can.',
            )}
            onChange={(event) => changeSource(event.target.value ? { url: event.target.value } : {})}
          />
        )}
      </div>
    </div>
  );
}

/** The file as students see it, or a message in its place when it does not load, such as from a blocked site. */
const MediaPreview: React.FC<{ kind: MediaKind; src: string; uuid?: string }> = ({ kind, src, uuid }) => {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const onError = () => setFailed(true);

  if (failed && kind !== 'file') {
    const messages = {
      image: t('imageNotLoaded', 'The image could not be loaded'),
      video: t('videoNotLoaded', 'The video could not be loaded'),
      audio: t('audioNotLoaded', 'The audio could not be loaded'),
    };
    return <p className={styles.blockError}>{messages[kind]}</p>;
  }

  switch (kind) {
    case 'image':
      return <img className={styles.preview} src={src} alt="" onError={onError} />;
    case 'video':
      return <video className={styles.preview} src={src} controls onError={onError} />;
    case 'audio':
      return <audio className={styles.audioPreview} src={src} controls onError={onError} />;
    case 'file':
      return (
        <div className={styles.filePreview}>
          <FileBlock uuid={uuid} />
        </div>
      );
  }
};

export default MediaField;
