import { restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';

// Content-Range gives the size of the whole file; a HEAD request loses Content-Length on the way.
const firstByteRequest = { headers: { Range: 'bytes=0-0' } };
// A file's name and size do not change.
const fileInfoConfig = { revalidateOnFocus: false, shouldRetryOnError: false };

/** Reads the name and size of an uploaded file from its headers, downloading only its first byte. */
export function useMediaFile(uuid: string | undefined) {
  const { data, ...rest } = useOpenmrsSWR(uuid ? `${restBaseUrl}/training/media/${uuid}` : null, {
    fetchInit: firstByteRequest,
    swrConfig: fileInfoConfig,
  });
  const size = Number(data?.headers.get('Content-Range')?.split('/')[1]);

  return {
    filename: parseFilename(data?.headers.get('Content-Disposition')),
    size: size > 0 ? size : undefined,
    ...rest,
  };
}

/** Reads the file name from a Content-Disposition header, which gives a name outside ASCII as filename*. */
export function parseFilename(contentDisposition: string | null | undefined) {
  const encoded = contentDisposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  return encoded ? decodeURIComponent(encoded) : contentDisposition?.match(/filename="([^"]*)"/i)?.[1];
}
