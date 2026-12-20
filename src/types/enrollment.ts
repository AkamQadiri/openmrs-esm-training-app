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
  /** The share in percent of the required exercises answered correctly, or null if the course needs none. */
  score?: number | null;
  /** Whether the student completed the course with a score that reaches its pass mark; null without a pass mark. */
  passed?: boolean | null;
}

export interface ModuleProgress {
  uuid: string;
  courseModule: OpenmrsResource;
  completed: boolean;
}
