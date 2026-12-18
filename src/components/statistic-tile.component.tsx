import React from 'react';
import { Tile } from '@carbon/react';
import styles from './statistic-tile.scss';

interface StatisticTileProps {
  label: string;
  value: React.ReactNode;
}

const StatisticTile: React.FC<StatisticTileProps> = ({ label, value }) => (
  <Tile className={styles.tile}>
    <p className={styles.label}>{label}</p>
    <p className={styles.value}>{value}</p>
  </Tile>
);

export default StatisticTile;
