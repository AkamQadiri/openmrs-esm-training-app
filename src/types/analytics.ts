import { type User } from './common';
import { type ModuleType } from './course';
import { type ExerciseType } from './exercise';

export interface CourseAnalytics {
  totalEnrollments: number;
  inProgressEnrollments: number;
  completedEnrollments: number;
  completionRate: number;
  assignedEnrollments: number;
  overdueEnrollments: number;
  /** The average score in percent of the completed enrollments, if any is completed and the course needs exercises. */
  averageScore?: number;
  passMark?: number;
  /** The completed enrollments that reach the pass mark, if the course has one. */
  passedEnrollments?: number;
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
  /** How many students gave each answer on their first try, for a multiple choice or true or false exercise. */
  answerDistribution?: AnswerCount[];
}

export interface AnswerCount {
  /** The option id, or "true" or "false". */
  answer: string;
  /** The option's text, for a multiple choice exercise. */
  label?: string;
  correct: boolean;
  count: number;
}

/** A student's enrollment in a course, as the course analytics list it. Dates are ISO 8601. */
export interface CourseStudent {
  uuid: string;
  user: User & { person: { display: string } };
  progressPercentage: number;
  dateEnrolled: string;
  dateLastAccessed?: string;
  dateCompleted?: string;
  assigned?: boolean;
  dateDue?: string;
  score?: number | null;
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
  enrollmentUuid: string;
  courseUuid: string;
  courseName: string;
  dateEnrolled: number;
  dateCompleted?: number;
  dateLastAccessed?: number;
  progressPercentage: number;
  assigned: boolean;
  dateDue?: number;
  test: boolean;
  score?: number | null;
}
