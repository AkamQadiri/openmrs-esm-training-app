import { showModal } from '@openmrs/esm-framework';
import { type ConfirmModalProps } from '../components/confirm.modal';

let isConfirmOpen = false;

/**
 * Asks the user to confirm in a dialog. A call while a confirm dialog is open does nothing: a second click or Enter
 * before the dialog takes the focus would otherwise stack another dialog and do the action twice.
 */
export function showConfirmModal(props: Omit<ConfirmModalProps, 'close'>) {
  if (isConfirmOpen) {
    return;
  }
  isConfirmOpen = true;
  showModal('training-confirm-modal', { size: 'sm', ...props }, () => {
    isConfirmOpen = false;
  });
}
