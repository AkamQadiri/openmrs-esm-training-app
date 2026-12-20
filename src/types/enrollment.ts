import { type OpenmrsResource } from '@openmrs/esm-framework';

export interface CourseEnrollment {
  uuid: string;
  course: OpenmrsResource;
  dateCompleted?: string;
  progressPercentage: number;
  lastAccessedModule?: OpenmrsResource;
  /** Whether a course manager assigned the course to the student. */
  assigned?: boolean;
  dateDue?: string;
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
}

export interface ModuleProgress {
  uuid: string;
  courseModule: OpenmrsResource;
  completed: boolean;
}
