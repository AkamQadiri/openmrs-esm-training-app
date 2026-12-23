import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Says how many results a search or a filter left, for those who cannot see a table change. It stays in the page while
 * the results load, as screen readers announce only the changes to a status region that is already there.
 */
const ResultCount: React.FC<{ count: number | null }> = ({ count }) => {
  const { t } = useTranslation();

  return (
    <p role="status" className="cds--visually-hidden">
      {count != null && t('resultsShown', '{{count}} results', { count, defaultValue_one: '{{count}} result' })}
    </p>
  );
};

export default ResultCount;

/**
 * Reports how many results a table found, for a {@link ResultCount} outside it: none while the first page loads or
 * after it failed.
 */
export function useReportResultCount(
  onResultCount: (count: number | null) => void,
  {
    totalCount,
    isLoading,
    isEmpty,
    error,
  }: { totalCount: number; isLoading: boolean; isEmpty: boolean; error: unknown },
) {
  const count = error || (isLoading && isEmpty) ? null : totalCount;
  useEffect(() => onResultCount(count), [onResultCount, count]);
}
