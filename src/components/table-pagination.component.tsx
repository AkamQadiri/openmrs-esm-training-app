import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pagination } from '@carbon/react';
import { isDesktop, useLayoutType } from '@openmrs/esm-framework';
import styles from './table-pagination.scss';

/** The page sizes that a paged table offers, the first one by default. */
export const pageSizes = [10, 25, 50];

interface TablePaginationProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onChange: (change: { page: number; pageSize: number }) => void;
}

/** The pagination under a table whose pages the server gives, with translated labels. */
const TablePagination: React.FC<TablePaginationProps> = ({ page, pageSize, totalItems, onChange }) => {
  const { t } = useTranslation();
  const layout = useLayoutType();

  return (
    <Pagination
      className={styles.pagination}
      size={isDesktop(layout) ? 'sm' : 'lg'}
      forwardText={t('nextPage', 'Next page')}
      backwardText={t('previousPage', 'Previous page')}
      itemsPerPageText={t('itemsPerPage', 'Items per page:')}
      itemRangeText={(min, max, total) =>
        t('paginationItemRange', '{{min}}–{{max}} of {{count}} items', {
          min,
          max,
          count: total,
          defaultValue_one: '{{min}}–{{max}} of {{count}} item',
        })
      }
      pageRangeText={(_, total) =>
        t('paginationPageRange', 'of {{count}} pages', { count: total, defaultValue_one: 'of {{count}} page' })
      }
      pageSelectLabelText={(total) =>
        t('paginationPageSelect', 'Page of {{count}} pages', {
          count: total,
          defaultValue_one: 'Page of {{count}} page',
        })
      }
      page={page}
      pageSize={pageSize}
      pageSizes={pageSizes}
      totalItems={totalItems}
      onChange={onChange}
    />
  );
};

export default TablePagination;
