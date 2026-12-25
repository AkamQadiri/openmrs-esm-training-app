import React from 'react';
import { type i18n as I18n, type TFunction } from 'i18next';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';
import { fetchLesson } from '../../resources/lesson.resource';
import { type ContentBlock, type CourseStructure, type Lesson, type LocalizedText } from '../../types';
import { getTextLanguageAttributes } from '../../utils/content-language';
import { formatMinutes, getLocalizedMedia, getLocalizedText, getMediaUrl, isNotFoundError } from '../../utils/helpers';
import FormattedText from '../course-content/lessons/formatted-text.component';

const styles = `
  body { font: 1rem/1.5 system-ui, sans-serif; color: #161616; max-width: 48rem; margin: 0 auto; padding: 1rem; }
  article { border-block-start: 1px solid #c6c6c6; margin-block-start: 2rem; }
  img { max-width: 100%; height: auto; }
  figure { margin: 1rem 0; overflow-x: auto; }
  figcaption, .note { color: #525252; font-size: 0.875rem; }
  aside { border-inline-start: 4px solid #0f62fe; background: #edf5ff; padding: 0.5rem 1rem; margin: 1rem 0; }
  aside.success { border-color: #198038; background: #defbe6; }
  aside.warning { border-color: #f1c21b; background: #fcf4d6; }
  aside.error { border-color: #da1e28; background: #fff1f1; }
  table { border-collapse: collapse; }
  th, td { border: 1px solid #c6c6c6; padding: 0.5rem; text-align: start; vertical-align: top; }
  th { background: #e0e0e0; }
  @media print { article { break-before: page; border: 0; } }
`;

/**
 * Creates a web page with the course's lessons in the user's language, which needs no connection to read: the uploaded
 * pictures are in the page itself. Videos, audio, files and pictures on other sites are linked.
 */
export async function createLessonsPage(
  t: TFunction,
  i18n: I18n,
  courseUuid: string,
  course: CourseStructure,
): Promise<string> {
  const lessons = await Promise.all(
    course.modules
      .filter((module) => module.lesson)
      .map(async (module) => (await fetchLesson(module.lesson.uuid)).data),
  );
  const pictures = await fetchPictures(i18n.language, lessons);
  const page = document.implementation.createHTMLDocument();
  page.title = course.name;
  page.documentElement.lang = i18n.language;
  page.documentElement.dir = i18n.dir();
  page.head.insertAdjacentHTML(
    'afterbegin',
    `<meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${styles}</style>`,
  );
  const root = createRoot(page.body);
  flushSync(() =>
    root.render(
      <main>
        <h1 dir="auto">{course.name}</h1>
        <p dir="auto">{course.description}</p>
        <p className="note">
          {t('lessonsPageNote', 'Exercises, videos, audio and files need a connection.')}{' '}
          <a href={toAbsoluteUrl(`${window.getOpenmrsSpaBase()}training/courses/${courseUuid}`)}>
            {t('openCourse', 'Open the course')}
          </a>
        </p>
        <nav aria-label={t('lessons', 'Lessons')}>
          <ol>
            {lessons.map((lesson, index) => (
              <li key={index} dir="auto">
                <a href={`#lesson-${index + 1}`}>{lesson.name}</a>
              </li>
            ))}
          </ol>
        </nav>
        {lessons.map((lesson, index) => (
          <article key={index} id={`lesson-${index + 1}`}>
            <h2 dir="auto">{lesson.name}</h2>
            {lesson.estimatedMinutes > 0 && <p className="note">{formatMinutes(lesson.estimatedMinutes)}</p>}
            {lesson.content?.map((block, blockIndex) => (
              <Block key={blockIndex} t={t} i18n={i18n} block={block} pictures={pictures} />
            ))}
          </article>
        ))}
      </main>,
    ),
  );
  const html = page.documentElement.outerHTML;
  root.unmount();
  return `<!DOCTYPE html>${html}`;
}

/** Fetches the uploaded pictures of the lessons as data: addresses, by uuid, without the ones that no longer exist. */
async function fetchPictures(language: string, lessons: Array<Lesson>): Promise<Map<string, string>> {
  const uuids = new Set(
    lessons
      .flatMap((lesson) => lesson.content ?? [])
      .map((block) => (block.type === 'image' ? getLocalizedMedia(language, block.properties ?? {}).uuid : undefined))
      .filter(Boolean),
  );
  const pictures = new Map<string, string>();
  await Promise.all(
    [...uuids].map(async (uuid) => {
      try {
        const response = await openmrsFetch(`${restBaseUrl}/training/media/${uuid}`, { headers: { Accept: '*/*' } });
        pictures.set(uuid, await toDataUrl(await response.blob()));
      } catch (error) {
        // The page then links to the picture, as the lesson says that it does not load.
        if (!isNotFoundError(error)) {
          throw error;
        }
      }
    }),
  );
  return pictures;
}

function toDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

interface BlockProps {
  // The page is rendered on its own, outside the app that gives components their translations.
  t: TFunction;
  i18n: I18n;
  block: ContentBlock;
  pictures: Map<string, string>;
}

/** A lesson block as plain HTML, since the app's styles are not on the page. */
const Block: React.FC<BlockProps> = ({ t, i18n, block, pictures }) => {
  const localize = (text: LocalizedText | undefined) => getLocalizedText(i18n.language, text);
  const languageOf = (text: LocalizedText | undefined) => getTextLanguageAttributes(i18n, text);

  switch (block.type) {
    case 'heading': {
      // The lesson name is a level 2 heading here, where it is the level 1 heading of its page in the app.
      const Heading = `h${Math.min(Math.max(block.properties?.level ?? 2, 2) + 1, 6)}` as 'h3';
      return <Heading {...languageOf(block.content)}>{localize(block.content)}</Heading>;
    }
    case 'paragraph':
      return (
        <p {...languageOf(block.content)}>
          <FormattedText text={localize(block.content)} />
        </p>
      );
    case 'list': {
      const List = block.properties?.ordered ? 'ol' : 'ul';
      return (
        <List>
          {block.items?.map((item, index) => (
            <li key={index} {...languageOf(item)}>
              <FormattedText text={localize(item)} />
            </li>
          ))}
        </List>
      );
    }
    case 'alert':
      return (
        <aside className={block.properties?.variant} {...languageOf(block.content)}>
          {localize(block.properties?.title) && <strong>{localize(block.properties.title)}</strong>}
          <p>
            <FormattedText text={localize(block.content)} />
          </p>
        </aside>
      );
    case 'image': {
      const media = getLocalizedMedia(i18n.language, block.properties ?? {});
      const alt = localize(media.alt);
      const picture = pictures.get(media.uuid);
      return (
        <figure>
          {picture ? (
            <img src={picture} alt={alt} {...languageOf(media.alt)} />
          ) : (
            <a href={toAbsoluteUrl(getMediaUrl(media))}>{alt || t('image', 'Image')}</a>
          )}
          {media.caption && <figcaption {...languageOf(media.caption)}>{localize(media.caption)}</figcaption>}
        </figure>
      );
    }
    case 'video':
    case 'audio':
    case 'file': {
      const media = getLocalizedMedia(i18n.language, block.properties ?? {});
      const title = 'title' in media ? media.title : 'caption' in media ? media.caption : undefined;
      const labels = { video: t('video', 'Video'), audio: t('audio', 'Audio'), file: t('file', 'File') };
      return (
        <p>
          <a href={toAbsoluteUrl(getMediaUrl(media))} {...languageOf(title)}>
            {localize(title) || labels[block.type]}
          </a>
        </p>
      );
    }
    case 'table': {
      const { headers = [], rows = [], caption } = block.properties ?? {};
      return (
        <figure>
          <table>
            <thead>
              <tr>
                {headers.map((header, index) => (
                  <th key={index} scope="col" {...languageOf(header)}>
                    {localize(header)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} {...languageOf(cell)}>
                      {localize(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {caption && <figcaption {...languageOf(caption)}>{localize(caption)}</figcaption>}
        </figure>
      );
    }
  }
};

/** A page opened from the user's disk has no site that an address could be relative to. */
function toAbsoluteUrl(url: string | undefined): string | undefined {
  return url && new URL(url, window.location.origin).href;
}
