import i18next from 'i18next';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSessionStore, openmrsFetch, showToast, userHasAccess } from '@openmrs/esm-framework';
import { startTrainingReminders } from './start-reminders';

const user = { uuid: 'amina-uuid', privileges: [], roles: [] };

const signedIn = { loaded: true, session: { authenticated: true, user } };

function signIn() {
  vi.mocked(getSessionStore).mockReturnValue({
    getState: () => ({ loaded: false, session: null }),
    subscribe: (listener: (state: unknown) => void) => {
      listener(signedIn);
      return () => {};
    },
  } as never);
}

function mockEnrollments(results: Array<object>) {
  vi.mocked(openmrsFetch).mockResolvedValue({ data: { results } } as never);
}

const overdue = {
  uuid: 'e1',
  course: { uuid: 'c1', display: 'Registering patients' },
  progressPercentage: 0,
  assigned: true,
  dateDue: '2026-01-01',
  overdue: true,
};

describe('startTrainingReminders', () => {
  beforeEach(async () => {
    localStorage.clear();
    window.i18next = i18next.createInstance();
    await window.i18next.init({ lng: 'en', resources: {} });
    vi.mocked(userHasAccess).mockReturnValue(true);
    signIn();
  });

  it('shows a learner their reminders once a day', async () => {
    mockEnrollments([overdue]);

    startTrainingReminders('@openmrs/esm-training-app');
    await vi.waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
    expect(showToast).toHaveBeenCalledWith(expect.objectContaining({ kind: 'warning', title: 'Training reminders' }));
    expect(openmrsFetch).toHaveBeenCalledWith(expect.stringContaining('user=amina-uuid'));

    startTrainingReminders('@openmrs/esm-training-app');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(showToast).toHaveBeenCalledTimes(1);
  });

  it('checks a session that was loaded before the app started', async () => {
    mockEnrollments([overdue]);
    vi.mocked(getSessionStore).mockReturnValue({ getState: () => signedIn, subscribe: () => () => {} } as never);

    startTrainingReminders('@openmrs/esm-training-app');

    await vi.waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
  });

  it('shows nothing when there is nothing to remind of, and does not check again that day', async () => {
    mockEnrollments([{ ...overdue, dateCompleted: '2025-12-01T00:00:00.000Z' }]);

    startTrainingReminders('@openmrs/esm-training-app');
    await vi.waitFor(() => expect(localStorage.length).toBe(1));
    startTrainingReminders('@openmrs/esm-training-app');
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(showToast).not.toHaveBeenCalled();
    expect(openmrsFetch).toHaveBeenCalledTimes(1);
  });

  it('waits until the learner leaves the training app, where the toast would cover the buttons of a course page', async () => {
    mockEnrollments([overdue]);
    vi.mocked(getSessionStore).mockReturnValue({ getState: () => signedIn, subscribe: () => () => {} } as never);
    window.history.pushState({}, '', `${window.spaBase}/training/courses/c1`);

    startTrainingReminders('@openmrs/esm-training-app');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(openmrsFetch).not.toHaveBeenCalled();

    window.history.pushState({}, '', `${window.spaBase}/home`);
    window.dispatchEvent(new Event('single-spa:routing-event'));

    await vi.waitFor(() => expect(showToast).toHaveBeenCalledTimes(1));
  });

  it('does not look for a user who cannot take courses', async () => {
    vi.mocked(userHasAccess).mockReturnValue(false);

    startTrainingReminders('@openmrs/esm-training-app');
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(openmrsFetch).not.toHaveBeenCalled();
  });

  it('logs a failed fetch instead of letting it reach the framework, and tries again on the next start', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(openmrsFetch).mockRejectedValue(new TypeError('Failed to fetch'));

    startTrainingReminders('@openmrs/esm-training-app');

    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
    expect(showToast).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });
});
