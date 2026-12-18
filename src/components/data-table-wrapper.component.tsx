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

interface DataTableWrapperProps {
  /** The table's accessible name. */
  ariaLabel?: string;
  headers: Array<{ key: string; header: string }>;
  rows: Array<{ id: string; [key: string]: React.ReactNode }>;
}

const DataTableWrapper: React.FC<DataTableWrapperProps> = ({ ariaLabel, rows, headers }) => {
  const layout = useLayoutType();

  return (
    <DataTable rows={rows} headers={headers} size={isDesktop(layout) ? 'sm' : 'lg'} useZebraStyles>
      {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
        <TableContainer>
          <Table {...getTableProps()} aria-label={ariaLabel}>
            {/* A lesson table may have no headers. */}
            {headers.some((header) => header.header) && (
              <TableHead>
                <TableRow>
                  {headers.map((header) => (
                    <TableHeader {...getHeaderProps({ header })} key={header.key}>
                      {header.header}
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
