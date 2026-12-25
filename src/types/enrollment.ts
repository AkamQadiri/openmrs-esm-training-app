import { type OpenmrsResource } from '@openmrs/esm-framework';
import { type UserWithPerson } from './common';

export interface CourseEnrollment {
  uuid: string;
  course: OpenmrsResource;
  dateCompleted?: string;
  progressPercentage: number;
  lastAccessedModule?: OpenmrsResource;
  /** Whether a course manager assigned the course to the student. */
  assigned?: boolean;
  dateDue?: string;
  /** Whether the course was not completed by its due date, as the server tells by the day in its time zone. */
  overdue?: boolean;
  /** Whether a course manager enrolled to try out an unpublished course, which analytics leave out. */
  test?: boolean;
  /**
   * The share in percent of the required exercises answered correctly at the first try, kept from when the student
   * completed the course; null before then and if the course needs no exercises.
   */
  score?: number | null;
  /** The course's pass mark when the student completed it; null before then and without a pass mark. */
  passMark?: number | null;
  /** Whether the score reached the pass mark; null until the course is completed and without a pass mark. */
  passed?: boolean | null;
  /** The code that finds the completion record of the certificate; null until the course is completed. */
  verificationCode?: string | null;
  /** When a course manager last assigned the course; null when it is not assigned. */
  dateAssigned?: string | null;
  /** Whether the course was completed after its due date. */
  completedLate?: boolean;
  /** The last day the certificate is valid, such as "2027-12-31"; null without one or if it does not expire. */
  dateExpires?: string | null;
  /** Whether the certificate was revoked. */
  revoked?: boolean;
  /** Whether the student can take the course again, as their certificate expires soon, has expired or was revoked. */
  canRetake?: boolean;
}

/**
 * The record that a student completed a course, as their certificate shows it. A reset of the enrollment keeps it, so
 * a student has one for each time they completed the course.
 */
export interface CourseCompletion {
  uuid: string;
  verificationCode: string;
  user: UserWithPerson;
  course: { uuid: string; display: string };
  dateCompleted: string;
  score: number | null;
  passMark: number | null;
  passed: boolean | null;
  status: CertificateStatus;
  /** The last day the certificate is valid; null if it does not expire. */
  dateExpires: string | null;
  /** Why a course manager revoked the certificate. */
  revokeReason: string | null;
}

/** Not passed says that the student completed the course below its pass mark, without a certificate. */
export type CertificateStatus = 'VALID' | 'EXPIRED' | 'REVOKED' | 'NOT_PASSED';

export interface ModuleProgress {
  uuid: string;
  courseModule: OpenmrsResource;
  completed: boolean;
  /** Whether the course score counted the exercise; null until the course is completed. */
  countedInScore?: boolean | null;
}
