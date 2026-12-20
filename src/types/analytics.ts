import { type User } from './common';
import { type ModuleType } from './course';
import { type ExerciseType } from './exercise';

export interface CourseAnalytics {
  totalEnrollments: number;
  inProgressEnrollments: number;
  completedEnrollments: number;
  completionRate: number;
  moduleStatistics: ModuleStatistics[];
  feedbackSummary: FeedbackSummary;
}

export interface UserAnalytics {
  totalCoursesEnrolled: number;
  coursesCompleted: number;
  coursesInProgress: number;
  courseDetails: CourseDetail[];
}

/**
 * How many students started and completed a course module and, for an exercise, how the students who answered it did.
 * An exercise nobody answered has no answer statistics.
 */
export interface ModuleStatistics {
  moduleUuid: string;
  moduleType: ModuleType;
  required: boolean;
  name: string;
  studentsStarted: number;
  studentsCompleted: number;
  exerciseType?: ExerciseType;
  studentsAnswered?: number;
  firstTryPassRate?: number;
  averageAttempts?: number;
  medianTimeSpentMinutes?: number;
}

/** A student's enrollment in a course, as the course analytics list it. Dates are ISO 8601. */
export interface CourseStudent {
  uuid: string;
  user: User & { person: { display: string } };
  progressPercentage: number;
  dateEnrolled: string;
  dateLastAccessed?: string;
  dateCompleted?: string;
}

export interface FeedbackSummary {
  totalResponses: number;
  averageClarityRating: number;
  averageDifficultyRating: number;
  averageUsefulnessRating: number;
  averageOverallRating: number;
  comments: string[];
}

/** A user's progress in one course. Dates are epoch milliseconds. */
export interface CourseDetail {
  courseUuid: string;
  courseName: string;
  dateEnrolled: number;
  dateCompleted?: number;
  dateLastAccessed?: number;
  progressPercentage: number;
}
