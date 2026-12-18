import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { navigate, useLeftNav, userHasAccess, useSession } from '@openmrs/esm-framework';
import AnalyticsDashboard from './analytics/analytics-dashboard.component';
import CourseEditor from './authoring/course-editor.component';
import ExerciseEditor from './authoring/exercise-editor/exercise-editor.component';
import LessonEditor from './authoring/lesson-editor/lesson-editor.component';
import { PRIVILEGE_MANAGE_COURSES, PRIVILEGE_TAKE_COURSES, PRIVILEGE_VIEW_ANALYTICS } from './constants/privileges';
import CourseCatalog from './courses/course-catalog/course-catalog.component';
import CourseContent from './courses/course-content/course-content.component';
import CourseFeedback from './courses/course-content/course-feedback.component';
import CourseOverview from './courses/course-overview/course-overview.component';
import Dashboard from './dashboard/dashboard.component';
import BulkStudentCreation from './management/bulk-student-creation.component';
import styles from './root.scss';

const Root: React.FC = () => {
  const session = useSession();
  const canParticipate = userHasAccess(PRIVILEGE_TAKE_COURSES, session?.user);
  const canManage = userHasAccess(PRIVILEGE_MANAGE_COURSES, session?.user);
  const canViewAnalytics = userHasAccess(PRIVILEGE_VIEW_ANALYTICS, session?.user);

  const hasAnyAccess = canParticipate || canManage || canViewAnalytics;
  const defaultPage = canParticipate ? '/dashboard' : canViewAnalytics ? '/analytics' : '/bulk-create-students';

  useEffect(() => {
    if (session?.user && !hasAnyAccess) {
      navigate({ to: `${window.spaBase}/home` });
    }
  }, [session?.user, hasAnyAccess]);

  useLeftNav({
    name: 'training-left-panel-slot',
    basePath: window.spaBase,
  });

  return (
    <BrowserRouter basename={`${window.spaBase}/training`}>
      <main className={styles.container}>
        <Routes>
          <Route path="/" element={<Navigate to={defaultPage} replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/courses" element={<CourseCatalog />} />
          <Route path="/courses/:courseUuid" element={<CourseOverview />} />
          <Route path="/courses/:courseUuid/:contentType/:contentUuid" element={<CourseContent />} />
          <Route path="/courses/:courseUuid/feedback" element={<CourseFeedback />} />
          {canViewAnalytics && <Route path="/analytics" element={<AnalyticsDashboard />} />}
          {canManage && <Route path="/bulk-create-students" element={<BulkStudentCreation />} />}
          {canManage && <Route path="/courses/new" element={<CourseEditor />} />}
          {canManage && <Route path="/courses/:courseUuid/edit" element={<CourseEditor />} />}
          {canManage && <Route path="/courses/:courseUuid/edit/lessons/:lessonUuid" element={<LessonEditor />} />}
          {canManage && <Route path="/courses/:courseUuid/edit/exercises/:exerciseUuid" element={<ExerciseEditor />} />}
          {/* An unknown address, or a page the user has no privilege for, goes to the start page. Without any access
              the start page is not a route either, so it would redirect to itself; the effect above sends such users
              out of the app. */}
          {hasAnyAccess && <Route path="*" element={<Navigate to={defaultPage} replace />} />}
        </Routes>
      </main>
    </BrowserRouter>
  );
};

export default Root;
