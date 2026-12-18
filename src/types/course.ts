import { type Exercise } from './exercise';
import { type Lesson } from './lesson';

export type ModuleType = 'LESSON' | 'EXERCISE';

export interface Course {
  uuid: string;
  display: string;
  name: string;
  description?: string;
  estimatedMinutes?: number;
  version?: number;
  published?: boolean;
}

/** A course with its modules in order, holding only the fields the course structure request asks for. */
export interface CourseStructure
  extends Pick<Course, 'name' | 'description' | 'estimatedMinutes' | 'version' | 'published'> {
  modules: CourseModule[];
}

export interface CourseModule {
  uuid: string;
  display: string;
  moduleType: ModuleType;
  required: boolean;
  lesson?: Pick<Lesson, 'uuid' | 'name' | 'description' | 'estimatedMinutes'>;
  exercise?: Pick<Exercise, 'uuid' | 'name' | 'exerciseType'>;
}

export interface CourseFeedback {
  clarityRating: number;
  difficultyRating: number;
  usefulnessRating: number;
  overallRating: number;
  comment?: string;
}
