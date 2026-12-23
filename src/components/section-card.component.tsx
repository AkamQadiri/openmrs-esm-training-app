import React from 'react';
import classNames from 'classnames';
import { useLayoutType } from '@openmrs/esm-framework';
import styles from './section-card.scss';

interface SectionCardProps {
  /** Left out where the page header already names the only section. */
  title?: string;
  /** Shown at the right of the header, such as a button. */
  headerAction?: React.ReactNode;
  /** Pads the content; a table instead spans the card. */
  padded?: boolean;
  children: React.ReactNode;
}

/**
 * A section of a page as a white card with a header that looks like the O3 card header, as on the widgets of the
 * patient chart. The framework's CardHeader titles a card with an h4, which skips levels below the page's h1.
 */
const SectionCard: React.FC<SectionCardProps> = ({ title, headerAction, padded = false, children }) => {
  const isTablet = useLayoutType() === 'tablet';

  return (
    <section className={classNames(styles.card, { [styles.padded]: padded })}>
      {title && (
        <div className={classNames(styles.header, { [styles.tablet]: isTablet })}>
          <h2 className={styles.title}>{title}</h2>
          {headerAction}
        </div>
      )}
      {children}
    </section>
  );
};

export default SectionCard;
