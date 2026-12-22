import React from 'react';
import {
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
} from '@carbon/react';
import { isDesktop, useLayoutType } from '@openmrs/esm-framework';
import styles from './data-table-wrapper.scss';

interface DataTableWrapperProps {
  /** The table's accessible name. */
  ariaLabel?: string;
  /** A hidden header is read by screen readers only, such as one over a column of buttons. */
  headers: Array<{ key: string; header: string; isHidden?: boolean }>;
  rows: Array<{ id: string; [key: string]: React.ReactNode }>;
}

const DataTableWrapper: React.FC<DataTableWrapperProps> = ({ ariaLabel, rows, headers }) => {
  const layout = useLayoutType();
  // Carbon passes the headers on without fields of its own.
  const hiddenKeys = new Set(headers.filter((header) => header.isHidden).map((header) => header.key));

  return (
    <DataTable rows={rows} headers={headers} size={isDesktop(layout) ? 'sm' : 'lg'} useZebraStyles>
      {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
        <TableContainer className={styles.tableContainer}>
          <Table {...getTableProps()} aria-label={ariaLabel}>
            {/* A lesson table may have no headers. */}
            {headers.some((header) => header.header) && (
              <TableHead>
                <TableRow>
                  {headers.map((header) => (
                    <TableHeader {...getHeaderProps({ header })} key={header.key}>
                      {hiddenKeys.has(header.key) ? (
                        <span className="cds--visually-hidden">{header.header}</span>
                      ) : (
                        header.header
                      )}
                    </TableHeader>
                  ))}
                </TableRow>
              </TableHead>
            )}
            <TableBody>
              {rows.map((row) => (
                <TableRow {...getRowProps({ row })} key={row.id}>
                  {row.cells.map((cell) => (
                    <TableCell key={cell.id}>{cell.value}</TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </DataTable>
  );
};

export default DataTableWrapper;
