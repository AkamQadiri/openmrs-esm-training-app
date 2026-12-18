import React from 'react';
import { useTranslation } from 'react-i18next';
import { InlineNotification, SkeletonText } from '@carbon/react';
import { ErrorState } from '@openmrs/esm-framework';
import { DurationDisplay } from '../../../components';
import { useLesson } from '../../../resources/lesson.resource';
import LessonContentBlock from './lesson-content-block.component';
import styles from './lesson-viewer.scss';

interface LessonViewerProps {
  lessonUuid: string;
}

const LessonViewer: React.FC<LessonViewerProps> = ({ lessonUuid }) => {
  const { t } = useTranslation();
  const { lesson, isLoading, error } = useLesson(lessonUuid);

  if (isLoading) {
    return (
      <article className={styles.lessonContainer} aria-busy="true">
        <SkeletonText heading />
        <SkeletonText paragraph lineCount={6} />
      </article>
    );
  }

  if (error) {
    return <ErrorState headerTitle={t('lesson', 'Lesson')} error={error} />;
  }

  if (!lesson) {
    return (
      <InlineNotification kind="error" title={t('lessonNotFound', 'Lesson not found')} lowContrast hideCloseButton />
    );
  }

  return (
    <article className={styles.lessonContainer}>
      <header className={styles.lessonHeader}>
        <h1>{lesson.name}</h1>
        {lesson.estimatedMinutes > 0 && <DurationDisplay minutes={lesson.estimatedMinutes} />}
      </header>

      {lesson.content?.length > 0 ? (
        // Blocks have no ids, and a lesson's blocks do not change while it is shown.
        lesson.content.map((block, index) => <LessonContentBlock key={index} block={block} />)
      ) : (
        <p>{t('noContentAvailable', 'No content available')}</p>
      )}
    </article>
  );
};

export default LessonViewer;
