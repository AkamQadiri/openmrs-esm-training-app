import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { navigate, useLeftNav, useSession } from '@openmrs/esm-framework';
import AnalyticsDashboard from './analytics/analytics-dashboard.component';
import CourseEditor from './authoring/course-editor.component';
import ExerciseEditor from './authoring/exercise-editor/exercise-editor.component';
import LessonEditor from './authoring/lesson-editor/lesson-editor.component';
import CourseCatalog from './courses/course-catalog/course-catalog.component';
import CourseContent from './courses/course-content/course-content.component';
import CourseCertificate from './courses/course-content/course-certificate.component';
import CourseCompletion from './courses/course-content/course-completion.component';
import CourseOverview from './courses/course-overview/course-overview.component';
import Dashboard from './dashboard/dashboard.component';
import BulkStudentCreation from './management/bulk-student-creation.component';
import StudentMetadataPage from './management/student-metadata.component';
import { useTrainingAccess } from './utils/training-access';
import VerifyCertificate from './verification/verify-certificate.component';
import styles from './root.scss';

const Root: React.FC = () => {
  const user = useSession()?.user;
  const { canTakeCourses, canManageCourses, canViewAnalytics, hasAnyAccess } = useTrainingAccess();
  const defaultPage = canTakeCourses ? '/dashboard' : canViewAnalytics ? '/analytics' : '/bulk-create-students';

  useEffect(() => {
    if (user && !hasAnyAccess) {
      navigate({ to: `${window.spaBase}/home` });
    }
  }, [user, hasAnyAccess]);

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
          <Route path="/courses/:courseUuid/complete" element={<CourseCompletion />} />
          <Route path="/courses/:courseUuid/certificate" element={<CourseCertificate />} />
          {canViewAnalytics && <Route path="/analytics" element={<AnalyticsDashboard />} />}
          {(canViewAnalytics || canManageCourses) && <Route path="/verify" element={<VerifyCertificate />} />}
          {canManageCourses && (
            <>
              <Route path="/bulk-create-students" element={<BulkStudentCreation />} />
              <Route path="/student-metadata" element={<StudentMetadataPage />} />
              <Route path="/courses/new" element={<CourseEditor />} />
              <Route path="/courses/:courseUuid/edit" element={<CourseEditor />} />
              <Route path="/courses/:courseUuid/edit/lessons/:lessonUuid" element={<LessonEditor />} />
              <Route path="/courses/:courseUuid/edit/exercises/:exerciseUuid" element={<ExerciseEditor />} />
            </>
          )}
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
