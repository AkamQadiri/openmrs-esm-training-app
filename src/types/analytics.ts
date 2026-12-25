import { type User, type UserWithPerson } from './common';
import { type ModuleType } from './course';
import { type ExerciseType, type QuestionType } from './exercise';

export interface CourseAnalytics {
  totalEnrollments: number;
  /** The enrollments whose students have opened a module, without completing the course. */
  inProgressEnrollments: number;
  /** The enrollments whose students have opened no module since enrolling or since the course was last reset. */
  notStartedEnrollments: number;
  /** The enrollments completed with a pass or without a pass mark. */
  completedEnrollments: number;
  /** The enrollments completed below the pass mark. */
  notPassedEnrollments: number;
  completionRate: number;
  assignedEnrollments: number;
  overdueEnrollments: number;
  /** The average score in percent of the enrollments completed, passed or not, if there are any and the course needs
   * exercises. */
  averageScore?: number;
  passMark?: number;
  /** The completed enrollments that reach the pass mark, if the course has one. */
  passedEnrollments?: number;
  moduleStatistics: ModuleStatistics[];
  feedbackSummary: FeedbackSummary;
}

export interface UserAnalytics {
  totalCoursesEnrolled: number;
  /** The courses completed with a pass or without a pass mark. */
  coursesCompleted: number;
  /** The courses completed below the pass mark. */
  coursesNotPassed: number;
  /** The courses the user has opened a module of, without completing them. */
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
  /** How students answered each question of an exercise with several on their first try. */
  questions?: QuestionStatistics[];
}

export interface QuestionStatistics {
  id: string;
  type: QuestionType;
  firstTryPassRate: number;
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
  /** Whether the course was not completed by its due date, as the server tells by the day in its time zone. */
  overdue?: boolean;
  score?: number | null;
  /** Whether the student completed the course with a score that reaches its pass mark; null without a pass mark. */
  passed?: boolean | null;
  completedLate?: boolean;
  dateExpires?: string | null;
  revoked?: boolean;
}

/** Where a student is in a course, as the report of assigned training filters by it. */
export type EnrollmentStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'NOT_PASSED' | 'OVERDUE';

export interface AssignedEnrollment extends CourseStudent {
  course: { uuid: string; display: string; revision: number };
  dateAssigned: string;
  assignedBy: UserWithPerson;
  /** The module the student opened last, which no student who has not started has. */
  lastAccessedModule?: { uuid: string } | null;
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
  /** The day the course is due, such as "2026-12-31", through the end of which it is not overdue. */
  dateDue?: string;
  /** Whether the course was not completed by its due date, as the server tells by the day in its time zone. */
  overdue: boolean;
  test: boolean;
  score?: number | null;
  passed?: boolean | null;
  completedLate?: boolean;
  dateExpires?: string | null;
  revoked?: boolean;
  /** Whether the student can take the course again to get a new certificate. */
  canRetake?: boolean;
}
