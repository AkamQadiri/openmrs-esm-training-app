import { type TFunction } from 'i18next';
import { type ConfirmModalProps } from '../components/confirm.modal';
import { openModal } from './modal';

let isConfirmOpen = false;

/**
 * Asks the user to confirm in a dialog. A call while a confirm dialog is open does nothing: a second click or Enter
 * before the dialog takes the focus would otherwise stack another dialog and do the action twice.
 *
 * @returns whether the dialog opened
 */
export function showConfirmModal(props: Omit<ConfirmModalProps, 'close'>): boolean {
  if (isConfirmOpen) {
    return false;
  }
  isConfirmOpen = true;
  openModal('training-confirm-modal', { size: 'sm', ...props }, () => {
    isConfirmOpen = false;
  });
  return true;
}

/**
 * Asks an author whose save was refused, because the item was saved meanwhile, whether to save over it.
 *
 * @returns whether the dialog opened, which it does not while another confirm dialog is open
 */
export function confirmSaveOverNewerChanges(t: TFunction, saveAnyway: () => void): boolean {
  return showConfirmModal({
    title: t('saveOverNewerChangesQuestion', 'Save over newer changes?'),
    explanation: t(
      'saveOverNewerChangesExplanation',
      "This was saved after you opened it, by someone else or by you in another tab. If you save anyway, each part you changed replaces the newer one: a name, a description or the feedback messages in every language, or the whole content, including an exercise's correct answer. To keep the newer one, cancel, copy your changes and reload the page.",
    ),
    confirmLabel: t('saveAnyway', 'Save anyway'),
    onConfirm: saveAnyway,
  });
}
