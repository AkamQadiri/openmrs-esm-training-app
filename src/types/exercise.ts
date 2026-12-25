import { type LocalizedMedia } from './lesson';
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
  | (ExerciseBase & { exerciseType: 'FORM_CREATION'; content: FormCreationContent })
  | (ExerciseBase & { exerciseType: 'QUESTION_SET'; content: QuestionSetContent })
  | (ExerciseBase & { exerciseType: 'CLINIC_TASK'; content: ClinicTaskContent });

export type ExerciseType = Exercise['exerciseType'];

/** The types a question of an exercise with several questions can have. */
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'FILL_IN_BLANK' | 'MATCHING' | 'ORDERING';

/** One question of an exercise with several, whose content has the shape its type gives. */
export type Question = { id: string } & (
  | { type: 'MULTIPLE_CHOICE'; content: MultipleChoiceContent }
  | { type: 'TRUE_FALSE'; content: TrueFalseContent }
  | { type: 'FILL_IN_BLANK'; content: FillInBlankContent }
  | { type: 'MATCHING'; content: MatchingContent }
  | { type: 'ORDERING'; content: OrderingContent }
);

/** The messages a student sees after a correct or an incorrect answer. */
export interface QuestionFeedback {
  correct?: LocalizedText;
  incorrect?: LocalizedText;
  /** What to say about each option of a multiple choice that the student chose, by option id. */
  options?: Record<string, LocalizedText>;
}

export interface ExerciseFeedback extends QuestionFeedback {
  /** The messages of each question of an exercise with several, by question id. */
  questions?: Record<string, QuestionFeedback>;
}

/** A grade with its messages in the user's language, for an exercise or for one question of it. */
export interface Grade {
  correct?: boolean;
  /** The message for a correct or incorrect answer. */
  feedback?: string | null;
  /** The message of each option of a multiple choice that the answer chose, by option id. */
  optionFeedback?: Record<string, string> | null;
  /** Why the answer is wrong. */
  evaluationErrors?: string[] | null;
}

/** An answer's grade, and that of each question of an exercise with several. */
export interface ExerciseGrade extends Grade {
  questions?: Array<Grade & { id: string }> | null;
}

/** A student's try at an exercise, with its grade once it is completed. */
export interface ExerciseAttempt extends ExerciseGrade {
  uuid: string;
  exercise: Pick<Exercise, 'uuid'>;
  status: ExerciseAttemptStatus;
  /** Whether the student can try again after this attempt. */
  canRetry: boolean;
  /** The student's answer, in the shape its exercise type gives, or what they have entered of it so far. */
  response?: unknown;
  /**
   * The right answer in the shape of a response, once the student cannot get the exercise wrong again: the attempt was
   * correct, or the exercise allows no retries. Null before then, and for tasks done in OpenMRS.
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

/** An image with what it shows for those who cannot see it. */
export interface ExerciseImage extends LocalizedMedia {
  alt: LocalizedText;
}

export interface MultipleChoiceContent extends BaseExerciseContent {
  question: LocalizedText;
  options: MultipleChoiceOption[];
  /** Whether students can choose several options, and must choose every right one. */
  multipleAnswers?: boolean;
  /** Whether each student sees the options in an order of their own. */
  shuffleOptions?: boolean;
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
  selectedOptions: string[];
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

/** The answer to each question, by question id, in the shape its type gives. */
export interface QuestionSetResponse {
  answers: Record<string, unknown>;
}

export interface QuestionSetContent extends BaseExerciseContent {
  questions: Question[];
}

/** What to register and record for a made-up patient in O3. */
export interface ClinicTaskContent extends BaseExerciseContent {
  requirements: ClinicTaskRequirements;
}

/** A concept by its uuid, with the name that students look for. */
export interface NamedConcept {
  id: string;
  name: LocalizedText;
}

export interface ClinicTaskRequirements {
  patient: {
    givenName: string;
    familyName: string;
    gender?: 'M' | 'F' | 'O' | 'U';
    /** A day, such as "1990-05-17". */
    birthdate?: string;
  };
  /** The name of the type of the visit to start. */
  visitType?: string;
  observations?: ClinicObservation[];
  allergies?: ClinicAllergy[];
  conditions?: ClinicCondition[];
}

/** An observation with a number or text, or with a coded answer. */
export interface ClinicObservation {
  concept: NamedConcept;
  value?: string;
  answer?: NamedConcept;
}

export interface ClinicAllergy {
  concept: NamedConcept;
  severity?: NamedConcept;
  reactions?: Array<{ concept: NamedConcept }>;
}

export interface ClinicCondition {
  concept: NamedConcept;
  status?: 'ACTIVE' | 'INACTIVE';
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

/** The server finds the patient by the name in the task, and adds the patient's uuid to the answer it graded. */
export type ClinicTaskResponse = { patientUuid?: string };
