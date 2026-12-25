import { getLocale, openmrsFetch } from '@openmrs/esm-framework';
import { parseFilename } from '../resources/media.resource';

/** Saves a file to the user's downloads. */
export function saveFile(fileName: string, file: Blob) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Downloads a file from the server and saves it under the name the server gives, or else the fallback name. A failed
 * request rejects, where a link to the file would replace the page with the server's error.
 */
export async function downloadFile(path: string, fallbackName: string) {
  const response = await openmrsFetch(path, { headers: { Accept: '*/*' } });
  saveFile(parseFilename(response.headers.get('Content-Disposition')) || fallbackName, await response.blob());
}

/**
 * A file name from a translated title, such as "Registering patients students" and "csv", in lowercase words joined by
 * hyphens, in any script.
 */
export function toFileName(title: string, extension: string) {
  // Marks stay, since Khmer vowels, Arabic vowel signs and composed Vietnamese letters are written with them.
  const words = title
    .normalize('NFC')
    .toLocaleLowerCase(getLocale())
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '');
  return `${words || 'export'}.${extension}`;
}
