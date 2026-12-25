import { type i18n as I18n, type TFunction } from 'i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { type ContentBlock, type CourseStructure } from '../../types';
import { createLessonsPage } from './lessons-page';

const t = ((_: string, text: string) => text) as TFunction;
const french = { language: 'fr', dir: () => 'ltr' } as unknown as I18n;
const course = {
  name: 'Vitals <basics>',
  description: '',
  modules: [{ lesson: { uuid: 'lesson-uuid' } }, { exercise: { uuid: 'exercise-uuid' } }],
} as CourseStructure;

const content: Array<ContentBlock> = [
  { type: 'paragraph', content: { en: 'Take the **pulse** <script>alert(1)</script>', fr: 'Prenez le **pouls**' } },
  {
    type: 'image',
    properties: { uuid: 'english-image', languages: { fr: { uuid: 'french-image' } }, alt: { en: 'The form' } },
  },
  { type: 'video', properties: { uuid: 'video-uuid', caption: { en: 'Watch' } } },
];

async function createPage(pictureResponse: () => Promise<unknown>) {
  vi.mocked(openmrsFetch).mockImplementation(((url: string) =>
    url.includes('/lesson/')
      ? Promise.resolve({ data: { uuid: 'lesson-uuid', name: 'Pulse', content } })
      : pictureResponse()) as never);
  const html = await createLessonsPage(t, french, 'course-uuid', course);
  return new DOMParser().parseFromString(html, 'text/html');
}

describe('createLessonsPage', () => {
  beforeEach(() => {
    window.openmrsBase = '/openmrs';
    window.getOpenmrsSpaBase = () => '/openmrs/spa/';
  });

  it("holds the lessons in the user's language with their pictures, and links to what needs a connection", async () => {
    const page = await createPage(async () => ({ blob: async () => new Blob(['picture'], { type: 'image/png' }) }));

    expect(vi.mocked(openmrsFetch).mock.calls.map(([url]) => url)).toEqual([
      expect.stringContaining('/training/lesson/lesson-uuid'),
      expect.stringMatching(/\/training\/media\/french-image$/),
    ]);
    expect(page.documentElement.lang).toBe('fr');
    expect(page.title).toBe('Vitals <basics>');
    expect(page.querySelector('article strong')).toHaveTextContent('pouls');
    expect(page.querySelector('script')).toBeNull();
    expect(page.querySelector('img')).toHaveAttribute('src', `data:image/png;base64,${btoa('picture')}`);
    expect(page.querySelector('img')).toHaveAttribute('alt', 'The form');
    const video = Array.from(page.querySelectorAll('a')).find((link) => link.textContent === 'Watch');
    expect(video).toHaveAttribute('href', expect.stringMatching(/^http.*\/training\/media\/video-uuid$/));
  });

  it('links to a picture that no longer exists, but fails when the connection does', async () => {
    const page = await createPage(() => Promise.reject({ response: { status: 404 } }));
    expect(Array.from(page.querySelectorAll('article a')).map((link) => link.textContent)).toEqual([
      'The form',
      'Watch',
    ]);

    await expect(createPage(() => Promise.reject(new TypeError('Failed to fetch')))).rejects.toThrow('Failed to fetch');
  });
});
