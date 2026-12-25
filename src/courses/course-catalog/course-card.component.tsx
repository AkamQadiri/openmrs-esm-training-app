import React from 'react';
import { useTranslation } from 'react-i18next';
import { Tile, Button } from '@carbon/react';
import { navigate } from '@openmrs/esm-framework';
import {
  CourseCategoryTags,
  CourseLanguagesTag,
  CourseProgress,
  CourseStatusTag,
  DurationDisplay,
  EnrollmentTags,
} from '../../components';
import { type CourseEnrollment, type Course } from '../../types';
import { getCourseActionLabel, hasPartialEstimate, isTryOutOfPublishedCourse } from '../../utils/helpers';
import styles from './course-card.scss';

interface CourseCardProps {
  course: Course;
  enrollment: CourseEnrollment | undefined;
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
        <h2 className={styles.title} dir="auto">
          {course.name}
        </h2>
        <p className={styles.description} dir="auto">
          {course.description}
        </p>

        <footer className={styles.cardFooter}>
          <div className={styles.details}>
            {course.modules?.length > 0 && (
              <p className={styles.moduleCount}>
                {t('moduleCount', '{{count}} modules', {
                  count: course.modules.length,
                  defaultValue_one: '{{count}} module',
                })}
              </p>
            )}
            {course.estimatedMinutes > 0 && (
              <DurationDisplay minutes={course.estimatedMinutes} partial={hasPartialEstimate(course.modules)} />
            )}
            <CourseCategoryTags categories={course.categories} />
            <CourseLanguagesTag languages={course.languages} />
            <CourseStatusTag course={course} />
            {enrollment && <EnrollmentTags enrollment={enrollment} />}
          </div>
          <div className={styles.progress}>
            <CourseProgress enrollment={enrollment} />
          </div>
          <Button kind="primary" size="sm" onClick={handleViewCourse}>
            {enrollment && !isTryOutOfPublishedCourse(course, enrollment)
              ? getCourseActionLabel(t, enrollment)
              : t('viewCourse', 'View course')}
            {/* So that each card's button has its own name in a list of the page's buttons. */}
            <span className="cds--visually-hidden" dir="auto">
              {' '}
              {course.name}
            </span>
          </Button>
        </footer>
      </Tile>
    </article>
  );
};

export default CourseCard;
