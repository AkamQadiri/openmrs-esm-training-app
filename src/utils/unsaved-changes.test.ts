import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { showModal } from '@openmrs/esm-framework';
import { useUnsavedChangesPrompt } from './unsaved-changes';

/** Starts a navigation as single-spa announces it, and returns the function that can hold it. */
function navigateAway(newPath = '/openmrs/spa/training/courses') {
  const cancelNavigation = vi.fn();
  window.dispatchEvent(
    new CustomEvent('single-spa:before-routing-event', {
      detail: {
        oldUrl: 'http://localhost/openmrs/spa/training/courses/c1/edit',
        newUrl: `http://localhost${newPath}`,
        cancelNavigation,
      },
    }),
  );
  return cancelNavigation;
}

/** The answer the navigation gets once the user answers the dialog: true when it is cancelled. */
function answerDialog(cancelNavigation: ReturnType<typeof vi.fn>, answer: 'keepEditing' | 'discard') {
  const [name, props, onClose] = vi.mocked(showModal).mock.lastCall;
  expect(name).toBe('training-unsaved-changes-modal');
  if (answer === 'discard') {
    (props as { onDiscard: () => void }).onDiscard();
  }
  onClose();
  return cancelNavigation.mock.lastCall[0];
}

function closeTab() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('useUnsavedChangesPrompt', () => {
  it('lets the user leave a page without unsaved changes', () => {
    renderHook(() => useUnsavedChangesPrompt());

    expect(navigateAway()).not.toHaveBeenCalled();
    expect(closeTab()).toBe(false);
  });

  it('keeps the user on the page when they choose to keep editing', async () => {
    const { result } = renderHook(() => useUnsavedChangesPrompt());
    result.current(true);

    const cancelNavigation = navigateAway();

    await expect(answerDialog(cancelNavigation, 'keepEditing')).resolves.toBe(true);
    expect(closeTab()).toBe(true);
  });

  it('lets the user leave when they discard their changes', async () => {
    const { result } = renderHook(() => useUnsavedChangesPrompt());
    result.current(true);

    await expect(answerDialog(navigateAway(), 'discard')).resolves.toBe(false);
    expect(closeTab()).toBe(false);
  });

  it('does not ask when the address changes on the same page, or after the changes are saved', () => {
    const { result } = renderHook(() => useUnsavedChangesPrompt());
    result.current(true);

    expect(navigateAway('/openmrs/spa/training/courses/c1/edit?tab=2')).not.toHaveBeenCalled();
    result.current(false);
    expect(navigateAway()).not.toHaveBeenCalled();
  });

  it('stops asking once the page is gone', () => {
    const { result, unmount } = renderHook(() => useUnsavedChangesPrompt());
    result.current(true);
    unmount();

    expect(navigateAway()).not.toHaveBeenCalled();
    expect(closeTab()).toBe(false);
  });
});
