import { type OpenmrsResource } from '@openmrs/esm-framework';

export interface CourseEnrollment {
  uuid: string;
  display: string;
  course: OpenmrsResource;
  completedAt?: string;
  progressPercentage: number;
  lastAccessedModule?: OpenmrsResource;
}

export interface ModuleProgress {
  uuid: string;
  display: string;
  courseModule: OpenmrsResource;
  completed: boolean;
}
