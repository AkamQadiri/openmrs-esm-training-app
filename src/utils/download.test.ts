import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { downloadFile } from './download';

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
