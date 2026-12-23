import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ModalHeader } from '@carbon/react';
import { showModal } from '@openmrs/esm-framework';
import { openModal, useModalHeaderRef } from './modal';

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

describe('useModalHeaderRef', () => {
  // As the framework makes it.
  const Modal = ({ children }: { children?: React.ReactNode }) => (
    <div role="dialog" tabIndex={-1}>
      <ModalHeader ref={useModalHeaderRef()} closeModal={vi.fn()} label="Ada Lovelace" title="Registering patients" />
      {children}
    </div>
  );

  it('names the dialog by the header and moves the focus into it', () => {
    render(<Modal />);

    expect(screen.getByRole('dialog', { name: 'Ada Lovelace Registering patients' })).toHaveFocus();
  });

  it('leaves the focus to a control with autoFocus', () => {
    render(
      <Modal>
        <button autoFocus>Cancel</button>
      </Modal>,
    );

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });
});
