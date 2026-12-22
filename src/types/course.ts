import { type Exercise } from './exercise';
import { type Lesson } from './lesson';
import { type LocalizedText } from './localization';

export type ModuleType = 'LESSON' | 'EXERCISE';

export interface Course {
  uuid: string;
  name: string;
  /** The name in every language it is written in, which a search for the course matches. */
  names?: LocalizedText;
  description?: string;
  estimatedMinutes?: number;
  published?: boolean;
  /** A retired course is out of the catalog and cannot be enrolled in, but keeps its enrollments. */
  retired?: boolean;
  /** The languages every text of the course is in, English first. */
  languages?: Array<string>;
  /** The score in percent a student needs to pass, if the course has one. */
  passMark?: number;
  modules?: Array<Pick<CourseModule, 'uuid' | 'lesson' | 'exercise'>>;
}

/** A course with its modules in order, holding only the fields the course structure request asks for. */
export interface CourseStructure
  extends Pick<Course, 'name' | 'description' | 'estimatedMinutes' | 'published' | 'retired' | 'passMark'> {
  modules: CourseModule[];
}

export interface CourseModule {
  uuid: string;
  display: string;
  moduleType: ModuleType;
  required: boolean;
  lesson?: Pick<Lesson, 'uuid' | 'description' | 'estimatedMinutes'>;
  exercise?: Pick<Exercise, 'uuid' | 'exerciseType' | 'estimatedMinutes'>;
}

export interface CourseFeedback {
  clarityRating: number;
  difficultyRating: number;
  usefulnessRating: number;
  overallRating: number;
  comment?: string;
}
