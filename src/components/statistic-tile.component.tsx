import React from 'react';
import { Tile } from '@carbon/react';
import { formatNumber } from '../utils/helpers';
import styles from './statistic-tile.scss';

interface StatisticTileProps {
  label: string;
  /** A count, which is written as the user's language writes numbers, or a value formatted already. */
  value: React.ReactNode;
  /** A related figure under the value, such as a rate. */
  detail?: string;
}

/** A metric as a term and its value, so the tiles go in a description list. */
const StatisticTile: React.FC<StatisticTileProps> = ({ label, value, detail }) => (
  <Tile className={styles.tile}>
    <dt className={styles.label}>{label}</dt>
    <dd className={styles.value}>{typeof value === 'number' ? formatNumber(value) : value}</dd>
    {detail && <dd className={styles.detail}>{detail}</dd>}
  </Tile>
);

export default StatisticTile;
