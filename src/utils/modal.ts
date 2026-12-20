import { showModal } from '@openmrs/esm-framework';

/**
 * Opens a modal registered in routes.json, and moves the focus back to where it was, such as the button that opened
 * the modal, once it closes. The framework leaves the focus on the page instead, which sends a keyboard or screen
 * reader user back to its start.
 */
export function openModal(name: string, props: Record<string, unknown> = {}, onClose?: () => void) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  showModal(name, props, () => {
    onClose?.();
    // The modal is still in the page while this runs, and the action it confirmed may have removed the opener.
    setTimeout(() => {
      if (opener?.isConnected) {
        opener.focus();
      }
    });
  });
}
