import { useCallback, useEffect, useRef } from 'react';
import { showModal } from '@openmrs/esm-framework';

type BeforeRoutingEvent = CustomEvent<{
  oldUrl: string;
  newUrl: string;
  /** Holds the navigation until the promise settles, and cancels it if the promise gives true. */
  cancelNavigation?: (cancel: Promise<boolean>) => void;
}>;

/** What the dialog says. Each part left out says that unsaved changes will be lost. */
export interface LeavePrompt {
  title?: string;
  message?: string;
  stayLabel?: string;
  leaveLabel?: string;
}

/** Asks the user whether to discard their changes, and gives true if they choose to. */
export function confirmDiscard(prompt: LeavePrompt) {
  return new Promise<boolean>((resolve) => {
    showModal('training-unsaved-changes-modal', { size: 'sm', ...prompt, onDiscard: () => resolve(true) }, () =>
      resolve(false),
    );
  });
}

/**
 * Asks before the user leaves a page with unsaved changes: by a link, a button, the browser's back button or by
 * closing the tab. Returns the function that records whether there are unsaved changes. A page that moves on after
 * saving clears them first, which takes effect at once, unlike a state update.
 */
export function useUnsavedChangesPrompt({ title, message, stayLabel, leaveLabel }: LeavePrompt = {}) {
  const hasUnsavedChanges = useRef(false);

  useEffect(() => {
    // The framework's navigate and links go through single-spa, which react-router's blocker does not see. This is
    // the event the framework's workspaces hold a navigation with.
    const handleRouting = (event: BeforeRoutingEvent) => {
      const { oldUrl, newUrl, cancelNavigation } = event.detail;
      if (!hasUnsavedChanges.current || !cancelNavigation || new URL(oldUrl).pathname === new URL(newUrl).pathname) {
        return;
      }
      cancelNavigation(
        confirmDiscard({ title, message, stayLabel, leaveLabel }).then((discard) => {
          hasUnsavedChanges.current = !discard;
          return !discard;
        }),
      );
    };
    const handleUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedChanges.current) {
        event.preventDefault();
      }
    };

    window.addEventListener('single-spa:before-routing-event', handleRouting);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('single-spa:before-routing-event', handleRouting);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [title, message, stayLabel, leaveLabel]);

  return useCallback((value: boolean) => {
    hasUnsavedChanges.current = value;
  }, []);
}
