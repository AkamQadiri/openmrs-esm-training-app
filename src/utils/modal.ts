import { useCallback } from 'react';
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

/**
 * A ref for a modal's ModalHeader that names the framework's dialog by the header's label and title, and moves the
 * focus into the dialog, as the framework's dialog does neither. The dialog itself takes the focus, which a screen
 * reader reads with its name, rather than the header's close button, whose tooltip would cover the title. A control
 * with autoFocus further down, which React focuses after the header, takes the focus instead.
 */
export function useModalHeaderRef() {
  return useCallback((header: HTMLDivElement | null) => {
    const dialog = header?.closest<HTMLElement>('[role="dialog"]');
    if (!dialog) {
      return;
    }
    const headingIds = Array.from(header.querySelectorAll('h2[id]'), (heading) => heading.id);
    dialog.setAttribute('aria-labelledby', headingIds.join(' '));
    dialog.focus();
  }, []);
}
