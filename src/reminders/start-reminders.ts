import { getSessionStore, type SessionStore, userHasAccess } from '@openmrs/esm-framework';
import { PRIVILEGE_TAKE_COURSES } from '../constants/privileges';

const checkedDateKey = (userUuid: string) => `openmrs-training-reminders-checked:${userUuid}`;

/**
 * Checks a learner's training reminders once a day, when the app starts or once they log in, and shows them if there
 * are any. Anything assigned later that day shows on the dashboard. The code that fetches and shows them loads only
 * then, to keep the app's entry point small.
 *
 * In the training app the check waits until the learner leaves it: the dashboard shows the reminders, and the toast
 * would cover the buttons at the bottom of a course's pages.
 */
export function startTrainingReminders(moduleName: string) {
  let checkedUserUuid: string | undefined;
  const store = getSessionStore();
  const check = ({ session }: SessionStore) => {
    const user = session?.authenticated ? session.user : undefined;
    if (!user || user.uuid === checkedUserUuid || window.location.pathname.startsWith(`${window.spaBase}/training`)) {
      return;
    }
    checkedUserUuid = user.uuid;
    if (
      !userHasAccess(PRIVILEGE_TAKE_COURSES, user) ||
      localStorage.getItem(checkedDateKey(user.uuid)) === new Date().toDateString()
    ) {
      return;
    }
    import('./training-reminders')
      .then(({ showReminderToast }) => showReminderToast(moduleName, user.uuid))
      .then(() => localStorage.setItem(checkedDateKey(user.uuid), new Date().toDateString()))
      // The dashboard still shows the reminders, so a failure only costs the toast, which must not turn into the
      // framework's error toast on every start. The next start tries again.
      .catch((error) => console.error('Training reminders could not be shown', error));
  };
  // The store tells only of changes, and another app may have loaded the session already.
  check(store.getState());
  store.subscribe(check);
  window.addEventListener('single-spa:routing-event', () => check(store.getState()));
}
