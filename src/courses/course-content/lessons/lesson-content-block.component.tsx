import React from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification, UnorderedList, OrderedList, ListItem } from '@carbon/react';
import { restBaseUrl } from '@openmrs/esm-framework';
import { DataTableWrapper } from '../../../components';
import { type ContentBlock, type LocalizedText } from '../../../types';
import { getLocalizedText } from '../../../utils/helpers';
import styles from './lesson-content-block.scss';

/** Uploaded media is stored as a complex obs, whose file the REST module serves. */
function getMediaUrl({ uuid, url }: { uuid?: string; url?: string }) {
  return uuid ? `${window.openmrsBase}${restBaseUrl}/obs/${uuid}/value` : url;
}

interface LessonContentBlockProps {
  block: ContentBlock;
}

/* Rows and cells have no ids, and a lesson's blocks do not change while it is shown, so they are keyed by index. */
const LessonContentBlock: React.FC<LessonContentBlockProps> = ({ block }) => {
  const { t, i18n } = useTranslation();
  const localize = (text: LocalizedText | undefined) => getLocalizedText(i18n.language, text);
  const blockType: string = block.type;

  switch (block.type) {
    case 'heading': {
      // The lesson name is the page's h1, so content headings start at h2.
      const level = Math.max(block.properties?.level ?? 2, 2);
      const Heading = `h${level}` as 'h2';
      return <Heading className={styles.contentHeading}>{localize(block.content)}</Heading>;
    }

    case 'paragraph':
      return <p className={styles.contentParagraph}>{localize(block.content)}</p>;

    case 'list': {
      const List = block.properties?.ordered ? OrderedList : UnorderedList;
      return (
        <List className={styles.contentList}>
          {block.items?.map((item, index) => <ListItem key={index}>{localize(item)}</ListItem>)}
        </List>
      );
    }

    case 'alert':
      return (
        <InlineNotification
          kind={block.properties?.variant ?? 'info'}
          title={localize(block.properties?.title)}
          subtitle={localize(block.content)}
          lowContrast
          hideCloseButton
        />
      );

    case 'image': {
      const { alt, caption } = block.properties ?? {};
      const src = getMediaUrl(block.properties ?? {});
      if (!src) {
        return null;
      }
      return (
        <figure className={styles.contentFigure}>
          <img src={src} alt={localize(alt)} className={styles.contentImage} />
          {caption && <figcaption className={styles.contentCaption}>{localize(caption)}</figcaption>}
        </figure>
      );
    }

    case 'video': {
      const { caption } = block.properties ?? {};
      const src = getMediaUrl(block.properties ?? {});
      if (!src) {
        return null;
      }
      return (
        <figure className={styles.contentFigure}>
          <video controls className={styles.contentVideo}>
            <source src={src} />
            {t('videoNotSupported', 'Your browser does not support the video tag')}
          </video>
          {caption && <figcaption className={styles.contentCaption}>{localize(caption)}</figcaption>}
        </figure>
      );
    }

    case 'table': {
      const { headers = [], rows = [], caption } = block.properties ?? {};
      // A row may have more cells than there are headers; those columns get an empty header.
      const columnCount = Math.max(headers.length, ...rows.map((row) => row.length));
      const columns = Array.from({ length: columnCount }, (_, index) => ({
        key: `column${index}`,
        header: headers[index] ? localize(headers[index]) : '',
      }));
      return (
        <figure className={styles.contentTable}>
          <DataTableWrapper
            ariaLabel={caption ? localize(caption) : undefined}
            headers={columns}
            rows={rows.map((row, rowIndex) => ({
              id: String(rowIndex),
              ...Object.fromEntries(row.map((cell, cellIndex) => [`column${cellIndex}`, localize(cell)])),
            }))}
          />
          {caption && <figcaption className={styles.contentCaption}>{localize(caption)}</figcaption>}
        </figure>
      );
    }

    default:
      return (
        <p className={styles.unknownBlock}>
          {t('unknownBlockType', 'Unknown block type: {{type}}', { type: blockType })}
        </p>
      );
  }
};

export default LessonContentBlock;
