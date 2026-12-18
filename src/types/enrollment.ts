import { type OpenmrsResource } from '@openmrs/esm-framework';

export interface CourseEnrollment {
  uuid: string;
  course: OpenmrsResource;
  dateCompleted?: string;
  progressPercentage: number;
  lastAccessedModule?: OpenmrsResource;
}

export interface ModuleProgress {
  uuid: string;
  courseModule: OpenmrsResource;
  completed: boolean;
}
