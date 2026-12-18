import React from 'react';
import classNames from 'classnames';
import { CardHeader } from '@openmrs/esm-framework';
import styles from './section-card.scss';

interface SectionCardProps {
  title: string;
  /** Shown at the right of the header, such as a button. */
  headerAction?: React.ReactNode;
  /** Pads the content; a table instead spans the card. */
  padded?: boolean;
  children: React.ReactNode;
}

/** A section of a page as a white card with the O3 card header, like the widgets on the patient chart. */
const SectionCard: React.FC<SectionCardProps> = ({ title, headerAction, padded = false, children }) => (
  <section className={classNames(styles.card, { [styles.padded]: padded })}>
    <CardHeader title={title}>{headerAction}</CardHeader>
    {children}
  </section>
);

export default SectionCard;
