import { openmrsFetch } from '@openmrs/esm-framework';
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
