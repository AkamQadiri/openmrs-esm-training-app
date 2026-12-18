import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tile, Button } from '@carbon/react';
import { navigate } from '@openmrs/esm-framework';
import { CourseProgress, CourseTags, DurationDisplay } from '../../components';
import { type CourseEnrollment, type Course } from '../../types';
import styles from './course-card.scss';

interface CourseCardProps {
  course: Course;
  enrollment: CourseEnrollment;
}

const CourseCard: React.FC<CourseCardProps> = ({ course, enrollment }) => {
  const { t } = useTranslation();

  const handleViewCourse = () => {
    navigate({ to: `${window.spaBase}/training/courses/${course.uuid}` });
  };

  // Every card shows its parts in the same order, with the details, progress and button at the bottom so they
  // line up across a row whatever the length of the description.
  return (
    <article className={styles.card}>
      <Tile className={styles.tile}>
        <h2 className={styles.title}>{course.name}</h2>
        <p className={styles.description}>{course.description}</p>

        <footer className={styles.cardFooter}>
          <div className={styles.details}>
            {course.estimatedMinutes > 0 && <DurationDisplay minutes={course.estimatedMinutes} />}
            <CourseTags course={course} />
          </div>
          <div className={styles.progress}>
            <CourseProgress enrollment={enrollment} />
          </div>
          <Button kind="primary" size="sm" onClick={handleViewCourse}>
            {enrollment
              ? enrollment.completedAt
                ? t('reviewCourse', 'Review course')
                : enrollment.progressPercentage > 0
                  ? t('continueCourse', 'Continue course')
                  : t('startCourse', 'Start course')
              : t('viewCourse', 'View course')}
          </Button>
        </footer>
      </Tile>
    </article>
  );
};

export default CourseCard;
