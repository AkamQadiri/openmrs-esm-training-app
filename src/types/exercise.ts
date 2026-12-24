import { type LocalizedText } from './localization';

interface ExerciseBase {
  uuid: string;
  name: string;
  /** Whether a student can try again after a wrong answer. */
  allowRetry?: boolean;
  estimatedMinutes?: number;
  /** The character that OpenMRS's concept page takes before the decimals of a number, in the user's language. */
  decimalSeparator?: string;
}

/** An exercise in the full representation, whose content has the shape its type gives. */
export type Exercise =
  | (ExerciseBase & { exerciseType: 'MULTIPLE_CHOICE'; content: MultipleChoiceContent })
  | (ExerciseBase & { exerciseType: 'TRUE_FALSE'; content: TrueFalseContent })
  | (ExerciseBase & { exerciseType: 'FILL_IN_BLANK'; content: FillInBlankContent })
  | (ExerciseBase & { exerciseType: 'MATCHING'; content: MatchingContent })
  | (ExerciseBase & { exerciseType: 'ORDERING'; content: OrderingContent })
  | (ExerciseBase & { exerciseType: 'CONCEPT_CREATION'; content: ConceptCreationContent })
  | (ExerciseBase & { exerciseType: 'FORM_CREATION'; content: FormCreationContent });

export type ExerciseType = Exercise['exerciseType'];

/** The messages a student sees after a correct or an incorrect answer. */
export interface ExerciseFeedback {
  correct?: LocalizedText;
  incorrect?: LocalizedText;
}

export interface ExerciseAttempt {
  uuid: string;
  exercise: Pick<Exercise, 'uuid'>;
  correct?: boolean;
  status: ExerciseAttemptStatus;
  /** The exercise's message for a correct or incorrect answer, once the attempt is completed. */
  feedback?: string;
  /** Whether the student can try again after this attempt. */
  canRetry: boolean;
  /** Why the answer is wrong, only in the reply to a submission. */
  evaluationErrors?: string[];
  /** The student's answer, in the shape its exercise type gives, once the attempt is completed. */
  response?: unknown;
  /**
   * The right answer in the shape of a response, once the student cannot get the exercise wrong again: the attempt was
   * correct, or the exercise allows no retries. Null before then, and for concept and form creation.
   */
  correctAnswer?: unknown;
}

export type ExerciseAttemptStatus = 'IN_PROGRESS' | 'COMPLETED';

export interface BaseExerciseContent {
  instructions?: LocalizedText;
  hint?: LocalizedText;
  /** An image shown with the question, such as a screenshot it asks about. */
  image?: ExerciseImage;
}

/** An uploaded image, by its uuid, or one linked by its address, with what it shows for those who cannot see it. */
export interface ExerciseImage {
  uuid?: string;
  url?: string;
  alt: LocalizedText;
}

export interface MultipleChoiceContent extends BaseExerciseContent {
  question: LocalizedText;
  options: MultipleChoiceOption[];
}

export interface MultipleChoiceOption {
  id: string;
  text: LocalizedText;
}

export interface TrueFalseContent extends BaseExerciseContent {
  statement: LocalizedText;
}

export interface FillInBlankContent extends BaseExerciseContent {
  text: LocalizedText;
  options: LocalizedText[];
}

export interface MatchingContent extends BaseExerciseContent {
  leftItems: MatchingItem[];
  rightItems: MatchingItem[];
}

export interface MatchingItem {
  id: string;
  text: LocalizedText;
}

export interface MultipleChoiceResponse {
  selectedOption: string;
}

export interface TrueFalseResponse {
  answer: boolean;
}

/** The option text in each blank, by blank id. */
export type FillInBlankResponse = Record<string, string>;

/** The right item id matched to each left item id. */
export type MatchingResponse = Record<string, string>;

export interface OrderingResponse {
  order: string[];
}

/** Without a uuid, the concept the student created with the required name is checked. */
export interface ConceptCreationResponse {
  conceptUuid?: string;
}

/** Without a uuid, the form the student created with the required name is checked. */
export interface FormCreationResponse {
  formUuid?: string;
}

export interface OrderingContent extends BaseExerciseContent {
  items: OrderingItem[];
}

export interface OrderingItem {
  id: string;
  text: LocalizedText;
}

export interface ConceptCreationContent extends BaseExerciseContent {
  requirements: ConceptRequirements;
}

export interface NumericProperties {
  hiAbsolute?: number;
  hiCritical?: number;
  hiNormal?: number;
  lowAbsolute?: number;
  lowCritical?: number;
  lowNormal?: number;
  units?: string;
  allowDecimal?: boolean;
  displayPrecision?: number;
}

export interface ConceptRequirements {
  name?: {
    primary?: LocalizedText;
    synonyms?: LocalizedText[];
    searchTerms?: LocalizedText[];
    shortName?: LocalizedText;
  };
  description?: LocalizedText;
  class?: string;
  isSet?: boolean;
  setMembers?: Array<{
    conceptName?: LocalizedText;
  }>;
  datatype?: string;
  numericProperties?: NumericProperties;
  codedProperties?: Array<{
    conceptName: LocalizedText;
  }>;
  mappings?: Array<{
    relationship: string;
    source: string;
    code: string;
  }>;
  version?: string;
}

export interface FormCreationContent extends BaseExerciseContent {
  requirements: FormRequirements;
}

export interface FormRequirements {
  name: LocalizedText;
  description: LocalizedText;
  version: string;
  encounterType: string;
  published?: boolean;
  pages: FormPage[];
}

export interface FormPage {
  label: LocalizedText;
  sections: FormSection[];
}

export interface FormSection {
  label: LocalizedText;
  isExpanded?: boolean;
  questions: FormQuestion[];
}

export interface FormQuestion {
  id: LocalizedText;
  label: LocalizedText;
  required?: boolean;
  type: string;
  questionOptions: FormQuestionOptions;
}

export interface FormQuestionOptions {
  rendering: string;
  concept: {
    id: string;
    name: LocalizedText;
  };
  min: string;
  max: string;
}
