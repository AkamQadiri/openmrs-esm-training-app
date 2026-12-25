import { getAsyncLifecycle, defineConfigSchema, getSyncLifecycle } from '@openmrs/esm-framework';
import { configSchema } from './config-schema';
import { createLeftPanelLink } from './navigation/training-left-panel-link.component';
import HomeDashboardLink from './navigation/home-dashboard-link.component';
import TrainingLink from './navigation/training-link.component';
import { startTrainingReminders } from './reminders/start-reminders';

const moduleName = '@openmrs/esm-training-app';

const options = {
  featureName: 'training',
  moduleName,
};

export const importTranslation = require.context('../translations', false, /.json$/, 'lazy');

export function startupApp() {
  defineConfigSchema(moduleName, configSchema);
  startTrainingReminders(moduleName);
}

/** The page at `openmrsSpaBase() + 'training'`, which routes to the module's screens. */
export const root = getAsyncLifecycle(() => import('./root.component'), options);

export const trainingLink = getSyncLifecycle(TrainingLink, options);

export const continueLearningWidget = getAsyncLifecycle(
  () => import('./dashboard/continue-learning-widget.component'),
  options,
);

export const homeDashboardLink = getSyncLifecycle(HomeDashboardLink, options);

export const homeDashboard = getAsyncLifecycle(() => import('./dashboard/home-dashboard.component'), options);

export const confirmModal = getAsyncLifecycle(() => import('./components/confirm.modal'), options);

export const assignCourseModal = getAsyncLifecycle(
  () => import('./courses/course-overview/assign-course.modal'),
  options,
);

export const studentCourseModal = getAsyncLifecycle(() => import('./analytics/student-course.modal'), options);

export const changeDueDateModal = getAsyncLifecycle(() => import('./analytics/change-due-date.modal'), options);

export const revokeCertificateModal = getAsyncLifecycle(
  () => import('./certificates/revoke-certificate.modal'),
  options,
);

export const courseCategoriesModal = getAsyncLifecycle(() => import('./authoring/course-categories.modal'), options);

export const addExistingModuleModal = getAsyncLifecycle(() => import('./authoring/add-existing-module.modal'), options);

export const unsavedChangesModal = getAsyncLifecycle(() => import('./components/unsaved-changes.modal'), options);

// The links translate their key at runtime, so these comments are how the extractor finds them.
// t('dashboard', 'Dashboard')
export const dashboardLeftPanelLink = getSyncLifecycle(
  createLeftPanelLink({ name: 'dashboard', title: 'Dashboard', path: 'dashboard' }),
  options,
);
// t('courses', 'Courses')
export const coursesLeftPanelLink = getSyncLifecycle(
  createLeftPanelLink({ name: 'courses', title: 'Courses', path: 'courses' }),
  options,
);
// t('analytics', 'Analytics')
export const analyticsLeftPanelLink = getSyncLifecycle(
  createLeftPanelLink({ name: 'analytics', title: 'Analytics', path: 'analytics' }),
  options,
);
// t('bulkCreateStudents', 'Bulk create students')
export const bulkCreateStudentsLeftPanelLink = getSyncLifecycle(
  createLeftPanelLink({ name: 'bulkCreateStudents', title: 'Bulk create students', path: 'bulk-create-students' }),
  options,
);
// t('studentConceptsAndForms', 'Student concepts and forms')
export const studentMetadataLeftPanelLink = getSyncLifecycle(
  createLeftPanelLink({
    name: 'studentConceptsAndForms',
    title: 'Student concepts and forms',
    path: 'student-metadata',
  }),
  options,
);
