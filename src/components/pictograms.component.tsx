import React from 'react';
import classNames from 'classnames';
import styles from './pictograms.scss';

// The two colors of the framework's pictograms.
const dark = '#7BBCB9';
const light = '#CEE6E5';

interface TrainingPictogramProps {
  children: React.ReactNode;
  mirrorInRtl?: boolean;
}

/** Draws on the framework pictograms' 92 px canvas, so these sit in a page header the same way. */
function TrainingPictogram({ children, mirrorInRtl = true }: TrainingPictogramProps) {
  return (
    <svg
      className={classNames(styles.pictogram, { [styles.mirrorInRtl]: mirrorInRtl })}
      width={92}
      height={92}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** A progress ring with a check mark. A check mark keeps its direction in right-to-left languages. */
export function ProgressPictogram() {
  return (
    <TrainingPictogram mirrorInRtl={false}>
      <circle cx="40" cy="42" r="19" fill="none" stroke={light} strokeWidth="7" />
      <path d="M40 23A19 19 0 1 1 21 42" fill="none" stroke={dark} strokeWidth="7" strokeLinecap="round" />
      <path
        d="M31.5 42.5L37.5 48.5L49 36.5"
        fill="none"
        stroke={dark}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </TrainingPictogram>
  );
}

/** An open book with a bookmark. */
export function CoursesPictogram() {
  return (
    <TrainingPictogram>
      <path d="M17 25.5C25.5 21.5 33.5 22 39 26.5V59C33.5 55 25.5 54.5 17 58Z" fill={dark} />
      <path d="M63 25.5C54.5 21.5 46.5 22 41 26.5V59C46.5 55 54.5 54.5 63 58Z" fill={light} />
      <path
        d="M22.5 33H34M22.5 39.5H34M22.5 46H34"
        fill="none"
        stroke={light}
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path d="M46 39.5H57.5M46 46H57.5" fill="none" stroke={dark} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M52 22.6V33L55 30.5L58 33V23.6C56 23 54 22.7 52 22.6Z" fill={dark} />
    </TrainingPictogram>
  );
}

/** Rising bars with a trend line. */
export function AnalyticsPictogram() {
  return (
    <TrainingPictogram>
      <rect x="17" y="58" width="46" height="3.5" rx="1.75" fill={light} />
      <rect x="21" y="44" width="9" height="12" rx="2" fill={light} />
      <rect x="35.5" y="36" width="9" height="20" rx="2" fill={dark} />
      <rect x="50" y="27" width="9" height="29" rx="2" fill={dark} />
      <path
        d="M25.5 37L40 29L54.5 20"
        fill="none"
        stroke={light}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25.5" cy="37" r="3.5" fill={dark} />
      <circle cx="40" cy="29" r="3.5" fill={dark} />
      <circle cx="54.5" cy="20" r="3.5" fill={dark} />
    </TrainingPictogram>
  );
}

/** Two people with a plus badge. */
export function AddStudentsPictogram() {
  return (
    <TrainingPictogram>
      <circle cx="47" cy="26" r="6" fill={light} />
      <path d="M36 52C36 41.5 40.5 36 47 36C53.5 36 58 41.5 58 52Z" fill={light} />
      <circle cx="32" cy="31" r="7" fill={dark} />
      <path d="M19 62C19 49.5 24.5 42.5 32 42.5C39.5 42.5 45 49.5 45 62Z" fill={dark} />
      <circle cx="55" cy="53" r="9" fill={dark} />
      <rect x="49.5" y="51.25" width="11" height="3.5" rx="1.75" fill={light} />
      <rect x="53.25" y="47.5" width="3.5" height="11" rx="1.75" fill={light} />
    </TrainingPictogram>
  );
}
