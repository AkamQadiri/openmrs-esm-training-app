import { userHasAccess, useSession } from '@openmrs/esm-framework';
import {
  PRIVILEGE_MANAGE_COURSES,
  PRIVILEGE_PURGE_COURSES,
  PRIVILEGE_TAKE_COURSES,
  PRIVILEGE_VIEW_ANALYTICS,
} from '../constants/privileges';

/** Which parts of the training app the signed-in user may use. */
export function useTrainingAccess() {
  const user = useSession()?.user;
  const canTakeCourses = userHasAccess(PRIVILEGE_TAKE_COURSES, user);
  const canManageCourses = userHasAccess(PRIVILEGE_MANAGE_COURSES, user);
  const canViewAnalytics = userHasAccess(PRIVILEGE_VIEW_ANALYTICS, user);
  const canPurgeCourses = userHasAccess(PRIVILEGE_PURGE_COURSES, user);

  return {
    canTakeCourses,
    canManageCourses,
    canViewAnalytics,
    canPurgeCourses,
    hasAnyAccess: canTakeCourses || canManageCourses || canViewAnalytics,
  };
}
