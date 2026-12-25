/** The props of the inputs for one type of exercise or question. */
export interface AnswerInputProps<C, R> {
  content: C;
  /**
   * Receives what the student entered so far and whether it is complete enough to submit, on every change and at the
   * start when there is an answer already.
   */
  onResponseChange: (response: R, isComplete: boolean) => void;
  /** An earlier answer or an unfinished one, which the inputs start from. */
  initialResponse?: R;
  /** Shows the answer without letting the student change it. */
  readOnly?: boolean;
}
