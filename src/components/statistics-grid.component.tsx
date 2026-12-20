import React from 'react';
import styles from './statistics-grid.scss';

interface StatisticsGridProps {
  /** The statistic tiles. */
  children: React.ReactNode;
}

/** Lays out statistic tiles all in one row where they fit, else in two rows, and in one column on phones. */
const StatisticsGrid: React.FC<StatisticsGridProps> = ({ children }) => (
  <div className={styles.container}>
    <dl className={styles.grid} data-tiles={React.Children.toArray(children).length}>
      {children}
    </dl>
  </div>
);

export default StatisticsGrid;
