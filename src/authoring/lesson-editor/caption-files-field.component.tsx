import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, FileUploaderButton, Select, SelectItem } from '@carbon/react';
import { showSnackbar, TrashCanIcon } from '@openmrs/esm-framework';
import { InlineLoading } from '../../components';
import { type CaptionFile } from '../../types';
import { useLanguageName } from '../../utils/content-language';
import { getMediaUrl, getUploadErrorMessage } from '../../utils/helpers';
import { uploadMedia } from '../authoring.resource';
import { useEditingLanguages } from '../editing-language.component';
import styles from './lesson-editor.scss';

interface CaptionFilesFieldProps {
  id: string;
  captionFiles: Array<CaptionFile> | undefined;
  onChange: (captionFiles: Array<CaptionFile> | undefined) => void;
  onUploadingChange: (isUploading: boolean) => void;
}

/** The WebVTT caption files of a video or audio block, one per language. */
const CaptionFilesField: React.FC<CaptionFilesFieldProps> = ({
  id,
  captionFiles = [],
  onChange,
  onUploadingChange,
}) => {
  const { t } = useTranslation();
  const languageName = useLanguageName();
  const freeLanguages = useEditingLanguages().filter(
    (language) => !captionFiles.some((file) => file.language === language),
  );
  const [chosenLanguage, setChosenLanguage] = useState<string | undefined>();
  const language = chosenLanguage && freeLanguages.includes(chosenLanguage) ? chosenLanguage : freeLanguages[0];
  const [isUploading, setIsUploading] = useState(false);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    setIsUploading(true);
    onUploadingChange(true);
    try {
      // Some systems give .vtt files no type, which the server would refuse.
      const uuid = await uploadMedia(new File([file], file.name, { type: 'text/vtt' }));
      onChange([...captionFiles, { language, uuid }]);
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

  const remove = (removed: CaptionFile) => {
    const rest = captionFiles.filter((file) => file !== removed);
    onChange(rest.length > 0 ? rest : undefined);
  };

  return (
    <fieldset className={styles.captionFiles}>
      <legend>{t('captionFiles', 'Closed captions (WebVTT files)')}</legend>
      <p className={styles.helperText}>
        {t('captionFilesHelp', 'Students can turn captions on in the player. Upload one .vtt file per language.')}
      </p>
      {captionFiles.length > 0 && (
        <ul>
          {captionFiles.map((file) => (
            <li key={file.language} className={styles.captionFile}>
              <a href={getMediaUrl({ uuid: file.uuid })} target="_blank" rel="noopener noreferrer">
                {languageName(file.language)}
              </a>
              <Button
                kind="ghost"
                size="sm"
                hasIconOnly
                renderIcon={(props) => <TrashCanIcon size={16} {...props} />}
                iconDescription={t('removeCaptions', 'Remove the {{language}} captions', {
                  language: languageName(file.language),
                  interpolation: { escapeValue: false },
                })}
                onClick={() => remove(file)}
              />
            </li>
          ))}
        </ul>
      )}
      {language &&
        (isUploading ? (
          <InlineLoading description={t('uploading', 'Uploading...')} />
        ) : (
          <div className={styles.captionUpload}>
            <Select
              id={`${id}-caption-language`}
              labelText={t('language', 'Language')}
              value={language}
              onChange={(event) => setChosenLanguage(event.target.value)}
            >
              {freeLanguages.map((code) => (
                <SelectItem key={code} value={code} text={languageName(code)} />
              ))}
            </Select>
            <FileUploaderButton
              buttonKind="tertiary"
              size="md"
              labelText={t('uploadCaptions', 'Upload captions')}
              accept={['.vtt', 'text/vtt']}
              disableLabelChanges
              onChange={handleUpload}
            />
          </div>
        ))}
    </fieldset>
  );
};

export default CaptionFilesField;
