import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, SkeletonText } from '@carbon/react';
import { ErrorState, PrinterIcon } from '@openmrs/esm-framework';
import { DurationDisplay, InlineNotification } from '../../../components';
import { useLesson } from '../../../resources/lesson.resource';
import { type Lesson } from '../../../types';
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

  return <LessonBody lesson={lesson} printable />;
};

interface LessonBodyProps {
  lesson: Omit<Lesson, 'uuid'>;
  /** Offers to print the lesson, or save it as a PDF, without the menus around it. */
  printable?: boolean;
}

/** The lesson as students read it, which authors also see in its preview. */
export const LessonBody: React.FC<LessonBodyProps> = ({ lesson, printable = false }) => {
  const { t } = useTranslation();

  return (
    <article className={styles.lessonContainer}>
      <header className={styles.lessonHeader}>
        <h1 dir="auto">{lesson.name}</h1>
        <div className={styles.headerDetails}>
          {lesson.estimatedMinutes > 0 && <DurationDisplay minutes={lesson.estimatedMinutes} />}
          {printable && (
            <Button
              kind="ghost"
              size="sm"
              className={styles.printButton}
              renderIcon={(props) => <PrinterIcon size={16} {...props} />}
              onClick={() => window.print()}
            >
              {t('print', 'Print')}
            </Button>
          )}
        </div>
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
