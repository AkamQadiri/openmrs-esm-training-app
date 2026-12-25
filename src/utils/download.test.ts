import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { downloadFile, toFileName } from './download';

describe('downloadFile', () => {
  it('saves the file under the name the server gives', async () => {
    const file = new Blob(['zip']);
    vi.mocked(openmrsFetch).mockResolvedValue({
      headers: new Headers({ 'Content-Disposition': `attachment; filename*=UTF-8''Sant%C3%A9.zip` }),
      blob: async () => file,
    } as never);
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:course');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);

    await downloadFile('/ws/rest/v1/training/coursearchive/c1', 'course.zip');

    expect(createObjectURL).toHaveBeenCalledWith(file);
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('Santé.zip');
  });
});

describe('toFileName', () => {
  it('keeps the vowel signs of scripts that write them as marks', () => {
    expect(toFileName('សិស្ស ការចុះឈ្មោះអ្នកជំងឺ', 'csv')).toBe('សិស្ស-ការចុះឈ្មោះអ្នកជំងឺ.csv');
    expect(toFileName('Học viên Ghi nhận dấu hiệu sinh tồn', 'csv')).toBe('học-viên-ghi-nhận-dấu-hiệu-sinh-tồn.csv');
  });
});
