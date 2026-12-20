import { describe, expect, it, vi } from 'vitest';
import { showModal } from '@openmrs/esm-framework';
import { openModal } from './modal';

describe('openModal', () => {
  it('moves the focus back to the opener once the modal closes', async () => {
    const opener = document.createElement('button');
    document.body.append(opener);
    opener.focus();
    const onClose = vi.fn();

    openModal('training-confirm-modal', { size: 'sm' }, onClose);
    const [name, props, close] = vi.mocked(showModal).mock.lastCall;
    expect([name, props]).toEqual(['training-confirm-modal', { size: 'sm' }]);
    opener.blur();
    close();

    expect(onClose).toHaveBeenCalled();
    await vi.waitFor(() => expect(opener).toHaveFocus());
    opener.remove();
  });
});
