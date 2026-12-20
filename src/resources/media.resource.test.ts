import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useOpenmrsSWR } from '@openmrs/esm-framework';
import { parseFilename, useMediaFile } from './media.resource';

describe('useMediaFile', () => {
  it('asks for the first byte and reads the size of the whole file from Content-Range', () => {
    const headers = new Headers({
      'Content-Range': 'bytes 0-0/591',
      'Content-Length': '1',
      'Content-Disposition': "inline; filename*=UTF-8''handout.pdf",
    });
    vi.mocked(useOpenmrsSWR).mockReturnValue({ data: { headers } } as ReturnType<typeof useOpenmrsSWR>);

    const { result } = renderHook(() => useMediaFile('media-uuid'));

    expect(vi.mocked(useOpenmrsSWR).mock.calls[0][1].fetchInit).toEqual({ headers: { Range: 'bytes=0-0' } });
    expect(result.current.size).toBe(591);
    expect(result.current.filename).toBe('handout.pdf');
  });
});

describe('parseFilename', () => {
  it('reads a plain file name', () => {
    expect(parseFilename('inline; filename="guide.pdf"')).toBe('guide.pdf');
  });

  it('reads a file name outside ASCII, which the server encodes', () => {
    expect(parseFilename("attachment; filename*=UTF-8''Proc%C3%A9dure%20d%27accueil.pdf")).toBe(
      "Procédure d'accueil.pdf",
    );
  });

  it('gives nothing without a file name', () => {
    expect(parseFilename(null)).toBeUndefined();
  });
});
