import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification, UnorderedList, OrderedList, ListItem } from '@carbon/react';
import { DataTableWrapper } from '../../../components';
import { type CaptionFile, type ContentBlock, type LocalizedText } from '../../../types';
import { useContentLanguage, useLanguageName, useTextLanguageAttributes } from '../../../utils/content-language';
import { useMediaFile } from '../../../resources/media.resource';
import { formatFileSize, getLocalizedText, getMediaUrl } from '../../../utils/helpers';
import FileBlock from './file-block.component';
import FormattedText from './formatted-text.component';
import styles from './lesson-content-block.scss';

interface LessonContentBlockProps {
  block: ContentBlock;
}

/* Rows and cells have no ids, and a lesson's blocks do not change while it is shown, so they are keyed by index. */
const LessonContentBlock: React.FC<LessonContentBlockProps> = ({ block }) => {
  const { t, i18n } = useTranslation();
  const captionId = useId();
  const language = useContentLanguage();
  const localize = (text: LocalizedText | undefined) => getLocalizedText(language, text);
  const languageOf = useTextLanguageAttributes();
  const blockType: string = block.type;

  switch (block.type) {
    case 'heading': {
      // The lesson name is the page's h1, so content headings start at h2.
      const level = Math.max(block.properties?.level ?? 2, 2);
      const Heading = `h${level}` as 'h2';
      return (
        <Heading className={styles.contentHeading} {...languageOf(block.content)}>
          {localize(block.content)}
        </Heading>
      );
    }

    case 'paragraph':
      return (
        <p className={styles.contentParagraph} {...languageOf(block.content)}>
          <FormattedText text={localize(block.content)} />
        </p>
      );

    case 'list': {
      const List = block.properties?.ordered ? OrderedList : UnorderedList;
      return (
        <List className={styles.contentList}>
          {block.items?.map((item, index) => (
            <ListItem key={index} {...languageOf(item)}>
              <FormattedText text={localize(item)} />
            </ListItem>
          ))}
        </List>
      );
    }

    case 'alert':
      return (
        // The text goes in as children, since the subtitle takes only plain text.
        <InlineNotification
          kind={block.properties?.variant ?? 'info'}
          title={localize(block.properties?.title)}
          lowContrast
          hideCloseButton
        >
          <p className={styles.alertText} {...languageOf(block.content)}>
            <FormattedText text={localize(block.content)} />
          </p>
        </InlineNotification>
      );

    case 'image':
    case 'video':
    case 'audio': {
      const { alt, caption, uuid, captionFiles = [] } = block.properties ?? {};
      const src = getMediaUrl(block.properties ?? {});
      if (!src) {
        return null;
      }
      const label = localize(caption);
      const isVideo = blockType === 'video';
      const hasCaptions = captionFiles.length > 0;
      // An audio player shows no captions, so audio with captions plays in a video player, which does.
      const Player = isVideo || hasCaptions ? 'video' : 'audio';
      const playerClass = isVideo
        ? styles.contentVideo
        : hasCaptions
          ? styles.contentAudioWithCaptions
          : styles.contentAudio;
      return (
        <figure className={styles.contentFigure}>
          {blockType === 'image' ? (
            <img
              src={src}
              alt={localize(alt)}
              loading="lazy"
              decoding="async"
              className={styles.contentImage}
              {...languageOf(alt)}
            />
          ) : (
            // Players load only the length and first frame until played, which matters on slow connections.
            <Player
              controls
              preload="metadata"
              src={src}
              className={playerClass}
              // Named by the caption element, which carries the caption's language, so the player's own text keeps the page's.
              aria-labelledby={label ? captionId : undefined}
              aria-label={label ? undefined : isVideo ? t('video', 'Video') : t('audio', 'Audio')}
            >
              <CaptionTracks captionFiles={captionFiles} />
              {isVideo
                ? t('videoNotSupported', 'Your browser does not support the video tag')
                : t('audioNotSupported', 'Your browser does not support the audio tag')}
            </Player>
          )}
          {caption && (
            <figcaption id={captionId} className={styles.contentCaption} {...languageOf(caption)}>
              {label}
            </figcaption>
          )}
          {blockType !== 'image' && uuid && <MediaSize uuid={uuid} />}
        </figure>
      );
    }

    case 'file': {
      const { uuid, title } = block.properties ?? {};
      return uuid ? <FileBlock uuid={uuid} title={localize(title)} /> : null;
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
        // The table takes the language of its first header or cell, which sets the direction its columns run in.
        <figure
          className={styles.contentTable}
          {...languageOf([...headers, ...rows.flat()].find((text) => Object.values(text ?? {}).some(Boolean)))}
        >
          <DataTableWrapper
            ariaLabel={caption ? localize(caption) : undefined}
            headers={columns}
            rows={rows.map((row, rowIndex) => ({
              id: String(rowIndex),
              ...Object.fromEntries(row.map((cell, cellIndex) => [`column${cellIndex}`, localize(cell)])),
            }))}
          />
          {caption && (
            // Inside a table in another language, a caption in the page's language needs to say so.
            <figcaption
              className={styles.contentCaption}
              {...(languageOf(caption).lang ? languageOf(caption) : { lang: i18n.language, dir: i18n.dir() })}
            >
              {localize(caption)}
            </figcaption>
          )}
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

/** The caption files of a video or audio block, which the player offers to turn on. */
const CaptionTracks: React.FC<{ captionFiles: Array<CaptionFile> }> = ({ captionFiles }) => {
  const languageName = useLanguageName();
  return (
    <>
      {captionFiles.map((file) => (
        <track
          key={file.language}
          kind="captions"
          src={getMediaUrl({ uuid: file.uuid })}
          srcLang={file.language}
          label={languageName(file.language)}
        />
      ))}
    </>
  );
};

/** The size of an uploaded video or audio file, so that students on a slow connection know what playing it costs. */
const MediaSize: React.FC<{ uuid: string }> = ({ uuid }) => {
  const { size } = useMediaFile(uuid);
  return size != null ? <p className={styles.mediaSize}>{formatFileSize(size)}</p> : null;
};

export default LessonContentBlock;
