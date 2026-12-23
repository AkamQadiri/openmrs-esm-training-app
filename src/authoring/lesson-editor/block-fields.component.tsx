import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Checkbox, Select, SelectItem } from '@carbon/react';
import { type AlertKind, type ContentBlock, type HeadingProperties, type LocalizedText } from '../../types';
import { hasEnglish, isWebAddress } from '../../utils/helpers';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import CaptionFilesField from './caption-files-field.component';
import MediaField from './media-field.component';
import TableEditor from './table-editor.component';
import styles from './lesson-editor.scss';

export type BlockType = ContentBlock['type'];

/** A new, empty block of the type, with the properties the lesson content schema requires. */
export function createBlock(type: BlockType): ContentBlock {
  switch (type) {
    case 'heading':
      return { type, content: {}, properties: { level: 2 } };
    case 'list':
      return { type, items: [{}], properties: { ordered: false } };
    case 'alert':
      return { type, content: {}, properties: { variant: 'info' } };
    case 'image':
    case 'video':
    case 'audio':
    case 'file':
      return { type, properties: {} };
    case 'table':
      return { type, properties: { headers: [{}, {}], rows: [[{}, {}]] } };
    default:
      return { type: 'paragraph', content: {} };
  }
}

/** Whether an optional text is left out or has an English version. */
function isOptionalTextComplete(text: LocalizedText | undefined): boolean {
  return !text || Object.keys(text).length === 0 || hasEnglish(text);
}

function hasMedia(properties: { uuid?: string; url?: string }): boolean {
  return Boolean(properties.uuid) || isWebAddress(properties.url);
}

/**
 * Whether the author marked an image as decorative, which an empty English alt text says. The viewer gives the image
 * an empty alt attribute, so that screen readers skip it.
 */
function isDecorative(alt: LocalizedText | undefined): boolean {
  return alt?.en === '' && Object.keys(alt).length === 1;
}

/** An image needs a text for those who cannot see it, unless the author marked it as decorative. */
function hasAltText(alt: LocalizedText | undefined): boolean {
  return hasEnglish(alt) || isDecorative(alt);
}

/** Whether the block has what the server requires of it, so that saving its lesson does not fail on it. */
export function isBlockComplete(block: ContentBlock): boolean {
  switch (block.type) {
    case 'heading':
    case 'paragraph':
      return hasEnglish(block.content);
    case 'alert':
      return hasEnglish(block.content) && isOptionalTextComplete(block.properties?.title);
    case 'list':
      return (block.items ?? []).length > 0 && block.items.every(hasEnglish);
    case 'image':
      return (
        hasMedia(block.properties ?? {}) &&
        hasAltText(block.properties?.alt) &&
        isOptionalTextComplete(block.properties?.caption)
      );
    case 'video':
    case 'audio':
      return hasMedia(block.properties ?? {}) && isOptionalTextComplete(block.properties?.caption);
    case 'file':
      return Boolean(block.properties?.uuid) && isOptionalTextComplete(block.properties?.title);
    case 'table':
      return isOptionalTextComplete(block.properties?.caption);
  }
}

export function useBlockTypeLabels(): Record<BlockType, string> {
  const { t } = useTranslation();
  return {
    heading: t('heading', 'Heading'),
    paragraph: t('paragraph', 'Paragraph'),
    list: t('list', 'List'),
    alert: t('alert', 'Alert'),
    image: t('image', 'Image'),
    video: t('video', 'Video'),
    audio: t('audio', 'Audio'),
    file: t('pdfFile', 'PDF file'),
    table: t('table', 'Table'),
  };
}

interface BlockFieldsProps {
  id: string;
  block: ContentBlock;
  onChange: (block: ContentBlock) => void;
  onUploadingChange: (isUploading: boolean) => void;
  /** Marks the fields that keep the block from being saved. */
  showErrors?: boolean;
}

/** The fields of one lesson block, which depend on its type. */
const BlockFields: React.FC<BlockFieldsProps> = ({ id, block, onChange, onUploadingChange, showErrors = false }) => {
  const { t } = useTranslation();
  const textLabel = t('text', 'Text');
  // The examples are written left to right, as they are typed, so that a right-to-left page does not reorder them.
  const formattingHint = (
    <Trans
      i18nKey="formattingHint"
      defaults="Format with <syntax>**bold**</syntax>, <syntax>*italic*</syntax>, <syntax>`code`</syntax> and <syntax>[link text](https://example.org)</syntax>."
      components={{ syntax: <span dir="ltr" /> }}
    />
  );
  const requiredTextError = (text: LocalizedText | undefined) =>
    showErrors && !hasEnglish(text) ? t('enterEnglishText', 'Enter the text in English') : undefined;
  const optionalTextError = (text: LocalizedText | undefined) =>
    showErrors && !isOptionalTextComplete(text)
      ? t('addEnglishText', 'Add the English text too, which students see when there is no translation')
      : undefined;
  const mediaError = (properties: { uuid?: string; url?: string }) =>
    showErrors && !hasMedia(properties) ? t('chooseMedia', 'Upload a file or link to one') : undefined;

  switch (block.type) {
    case 'heading':
      return (
        <>
          <Select
            id={`${id}-level`}
            labelText={t('headingLevel', 'Heading level')}
            // The lesson's name is its level 1 heading, so the viewer shows an older level 1 heading at level 2.
            value={Math.max(block.properties?.level ?? 2, 2)}
            onChange={(event) =>
              onChange({
                ...block,
                properties: { ...block.properties, level: Number(event.target.value) as HeadingProperties['level'] },
              })
            }
          >
            {[2, 3, 4, 5, 6].map((level) => (
              <SelectItem key={level} value={level} text={String(level)} />
            ))}
          </Select>
          <LocalizedTextInput
            id={`${id}-text`}
            labelText={textLabel}
            value={block.content}
            onChange={(content) => onChange({ ...block, content })}
            invalidText={requiredTextError(block.content)}
          />
        </>
      );
    case 'paragraph':
      return (
        <LocalizedTextInput
          id={`${id}-text`}
          labelText={textLabel}
          helperText={formattingHint}
          value={block.content}
          onChange={(content) => onChange({ ...block, content })}
          invalidText={requiredTextError(block.content)}
          multiline
        />
      );
    case 'list':
      return (
        <>
          <Checkbox
            id={`${id}-ordered`}
            labelText={t('numberedList', 'Numbered list')}
            checked={block.properties?.ordered ?? false}
            onChange={(_, { checked }) => onChange({ ...block, properties: { ...block.properties, ordered: checked } })}
          />
          <ListEditor<LocalizedText>
            items={block.items ?? []}
            onChange={(items) => onChange({ ...block, items })}
            createItem={() => ({})}
            addLabel={t('addListItem', 'Add item')}
            itemLabel={(index) => t('itemNumber', 'Item {{number}}', { number: index + 1 })}
          >
            {(item, onItemChange, index) => (
              <LocalizedTextInput
                id={`${id}-item-${index}`}
                labelText={t('itemNumber', 'Item {{number}}', { number: index + 1 })}
                value={item}
                onChange={onItemChange}
                invalidText={requiredTextError(item)}
              />
            )}
          </ListEditor>
          {showErrors && (block.items ?? []).length === 0 && (
            <p className={styles.blockError} data-block-error>
              {t('addListItemRequired', 'Add at least one item')}
            </p>
          )}
        </>
      );
    case 'alert':
      return (
        <>
          <Select
            id={`${id}-variant`}
            labelText={t('alertKind', 'Kind')}
            value={block.properties?.variant ?? 'info'}
            onChange={(event) =>
              onChange({ ...block, properties: { ...block.properties, variant: event.target.value as AlertKind } })
            }
          >
            <SelectItem value="info" text={t('alertInfo', 'Information')} />
            <SelectItem value="success" text={t('alertSuccess', 'Good practice')} />
            <SelectItem value="warning" text={t('alertWarning', 'Warning')} />
            <SelectItem value="error" text={t('alertError', 'Danger')} />
          </Select>
          <LocalizedTextInput
            id={`${id}-title`}
            labelText={t('titleOptional', 'Title (optional)')}
            value={block.properties?.title}
            onChange={(title) => onChange({ ...block, properties: { variant: 'info', ...block.properties, title } })}
            invalidText={optionalTextError(block.properties?.title)}
          />
          <LocalizedTextInput
            id={`${id}-text`}
            labelText={textLabel}
            helperText={formattingHint}
            value={block.content}
            onChange={(content) => onChange({ ...block, content })}
            invalidText={requiredTextError(block.content)}
            multiline
          />
        </>
      );
    case 'image':
    case 'video':
    case 'audio': {
      const properties = block.properties ?? {};
      return (
        <>
          <MediaField
            id={id}
            kind={block.type}
            properties={properties}
            onChange={(changed) => onChange({ ...block, properties: changed })}
            onUploadingChange={onUploadingChange}
            invalidText={mediaError(properties)}
          />
          {block.type === 'image' && (
            <>
              {!isDecorative(properties.alt) && (
                <LocalizedTextInput
                  id={`${id}-alt`}
                  labelText={t('altText', 'Text for screen readers')}
                  helperText={t('altTextHelper', 'Describes the image for those who cannot see it.')}
                  value={properties.alt}
                  onChange={(alt) => onChange({ ...block, properties: { ...properties, alt } })}
                  invalidText={
                    showErrors && !hasAltText(properties.alt)
                      ? properties.alt
                        ? t('enterEnglishText', 'Enter the text in English')
                        : t('altTextRequired', 'Describe the image, or mark it as decorative.')
                      : undefined
                  }
                />
              )}
              <Checkbox
                id={`${id}-decorative`}
                labelText={t('decorativeImage', 'Decorative image, which adds nothing to the lesson')}
                helperText={t('decorativeImageHelper', 'Screen readers skip it.')}
                checked={isDecorative(properties.alt)}
                onChange={(_, { checked }) =>
                  onChange({ ...block, properties: { ...properties, alt: checked ? { en: '' } : undefined } })
                }
              />
            </>
          )}
          <LocalizedTextInput
            id={`${id}-caption`}
            labelText={t('captionOptional', 'Caption (optional)')}
            value={properties.caption}
            onChange={(caption) => onChange({ ...block, properties: { ...properties, caption } })}
            invalidText={optionalTextError(properties.caption)}
          />
          {block.type !== 'image' && (
            <CaptionFilesField
              id={id}
              captionFiles={properties.captionFiles}
              onChange={(captionFiles) => onChange({ ...block, properties: { ...properties, captionFiles } })}
              onUploadingChange={onUploadingChange}
            />
          )}
        </>
      );
    }
    case 'file': {
      const properties = block.properties ?? {};
      return (
        <>
          <MediaField
            id={id}
            kind="file"
            properties={properties}
            onChange={(changed) => onChange({ ...block, properties: changed })}
            onUploadingChange={onUploadingChange}
            invalidText={showErrors && !properties.uuid ? t('uploadFileRequired', 'Upload a file') : undefined}
          />
          <LocalizedTextInput
            id={`${id}-title`}
            labelText={t('titleOptional', 'Title (optional)')}
            helperText={t('fileTitleHelper', 'Without a title, students see the file name.')}
            value={properties.title}
            onChange={(title) => onChange({ ...block, properties: { ...properties, title } })}
            invalidText={optionalTextError(properties.title)}
          />
        </>
      );
    }
    case 'table': {
      const properties = block.properties ?? { headers: [{}], rows: [] };
      return (
        <>
          <TableEditor id={id} table={properties} onChange={(table) => onChange({ ...block, properties: table })} />
          <LocalizedTextInput
            id={`${id}-caption`}
            labelText={t('captionOptional', 'Caption (optional)')}
            value={properties.caption}
            onChange={(caption) => onChange({ ...block, properties: { ...properties, caption } })}
            invalidText={optionalTextError(properties.caption)}
          />
        </>
      );
    }
  }
};

export default BlockFields;
