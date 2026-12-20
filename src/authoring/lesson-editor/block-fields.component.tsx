import React from 'react';
import { useTranslation } from 'react-i18next';
import { Checkbox, Select, SelectItem } from '@carbon/react';
import { type AlertKind, type ContentBlock, type HeadingProperties, type LocalizedText } from '../../types';
import ListEditor from '../list-editor.component';
import LocalizedTextInput from '../localized-text-input.component';
import MediaField from './media-field.component';
import TableEditor from './table-editor.component';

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
}

/** The fields of one lesson block, which depend on its type. */
const BlockFields: React.FC<BlockFieldsProps> = ({ id, block, onChange, onUploadingChange }) => {
  const { t } = useTranslation();
  const textLabel = t('text', 'Text');

  switch (block.type) {
    case 'heading':
      return (
        <>
          <Select
            id={`${id}-level`}
            labelText={t('headingLevel', 'Heading level')}
            value={block.properties?.level ?? 2}
            onChange={(event) =>
              onChange({
                ...block,
                properties: { ...block.properties, level: Number(event.target.value) as HeadingProperties['level'] },
              })
            }
          >
            {[1, 2, 3, 4, 5, 6].map((level) => (
              <SelectItem key={level} value={level} text={String(level)} />
            ))}
          </Select>
          <LocalizedTextInput
            id={`${id}-text`}
            labelText={textLabel}
            value={block.content}
            onChange={(content) => onChange({ ...block, content })}
          />
        </>
      );
    case 'paragraph':
      return (
        <LocalizedTextInput
          id={`${id}-text`}
          labelText={textLabel}
          value={block.content}
          onChange={(content) => onChange({ ...block, content })}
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
              />
            )}
          </ListEditor>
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
          />
          <LocalizedTextInput
            id={`${id}-text`}
            labelText={textLabel}
            value={block.content}
            onChange={(content) => onChange({ ...block, content })}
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
          />
          {block.type === 'image' && (
            <LocalizedTextInput
              id={`${id}-alt`}
              labelText={t('altText', 'Text for screen readers')}
              helperText={t('altTextHelper', 'Describes the image for those who cannot see it.')}
              value={properties.alt}
              onChange={(alt) => onChange({ ...block, properties: { ...properties, alt } })}
            />
          )}
          <LocalizedTextInput
            id={`${id}-caption`}
            labelText={t('captionOptional', 'Caption (optional)')}
            value={properties.caption}
            onChange={(caption) => onChange({ ...block, properties: { ...properties, caption } })}
          />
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
          />
          <LocalizedTextInput
            id={`${id}-title`}
            labelText={t('titleOptional', 'Title (optional)')}
            helperText={t('fileTitleHelper', 'Without a title, students see the file name.')}
            value={properties.title}
            onChange={(title) => onChange({ ...block, properties: { ...properties, title } })}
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
          />
        </>
      );
    }
  }
};

export default BlockFields;
