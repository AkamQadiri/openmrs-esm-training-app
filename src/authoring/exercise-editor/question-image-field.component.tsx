import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { type ExerciseImage } from '../../types';
import { hasEnglish } from '../../utils/helpers';
import LocalizedTextInput from '../localized-text-input.component';
import MediaField, { hasMedia } from '../lesson-editor/media-field.component';
import { useEnglishTextError } from './exercise-content';
import styles from '../editor-page.scss';

/** The image while it is edited, which may not have its file or its text yet. */
type DraftImage = Partial<ExerciseImage>;

interface QuestionImageFieldProps {
  id: string;
  image: DraftImage | undefined;
  onChange: (image: DraftImage | undefined) => void;
  onUploadingChange: (isUploading: boolean) => void;
  /** Marks what the image is missing, after a save was refused. */
  showErrors: boolean;
}

/** Whether the image, if there is one, has the file and the English text the server requires. */
export function isQuestionImageComplete(image: DraftImage | undefined): boolean {
  return !image || (hasMedia(image) && hasEnglish(image.alt));
}

/** An optional image shown with the question, uploaded or linked, with what it shows for those who cannot see it. */
const QuestionImageField: React.FC<QuestionImageFieldProps> = ({
  id,
  image,
  onChange,
  onUploadingChange,
  showErrors,
}) => {
  const { t } = useTranslation();
  const englishTextError = useEnglishTextError(showErrors);
  // Emptied of its file and its text, the image is gone.
  const change = (changed: DraftImage) =>
    onChange(changed.uuid || changed.url || changed.alt || changed.languages ? changed : undefined);

  return (
    <fieldset className={styles.fieldGroup}>
      <legend className="cds--label">{t('questionImageOptional', 'Image with the question (optional)')}</legend>
      <MediaField
        id={`${id}-image`}
        kind="image"
        properties={image ?? {}}
        onChange={change}
        onUploadingChange={onUploadingChange}
        invalidText={
          showErrors && image && !hasMedia(image) ? t('uploadOrLinkImage', 'Upload or link an image') : undefined
        }
      />
      {image && (
        <>
          <LocalizedTextInput
            id={`${id}-image-alt`}
            labelText={t('altText', 'Text for screen readers')}
            helperText={t('altTextHelper', 'Describes the image for those who cannot see it.')}
            value={image.alt}
            onChange={(alt) => change({ ...image, alt })}
            invalidText={englishTextError(image.alt)}
          />
          <Button kind="ghost" size="sm" onClick={() => onChange(undefined)}>
            {t('removeImage', 'Remove image')}
          </Button>
        </>
      )}
    </fieldset>
  );
};

export default QuestionImageField;
