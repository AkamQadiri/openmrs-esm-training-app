import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@carbon/react';
import { AddIcon, TrashCanIcon } from '@openmrs/esm-framework';
import { type LocalizedText, type TableProperties } from '../../types';
import LocalizedTextInput from '../localized-text-input.component';
import styles from './lesson-editor.scss';

interface TableEditorProps {
  id: string;
  table: TableProperties;
  onChange: (table: TableProperties) => void;
}

/** Edits the cells of a table block, with a button to remove each column and each row. */
const TableEditor: React.FC<TableEditorProps> = ({ id, table, onChange }) => {
  const { t } = useTranslation();
  const { headers } = table;
  // A table made elsewhere can have rows shorter than its header, whose missing cells are edited as empty ones.
  const rows = table.rows.map((row) => headers.map((_, column) => row[column] ?? {}));
  const without = <T,>(items: T[], index: number) => items.filter((_, i) => i !== index);
  const replaced = <T,>(items: T[], index: number, item: T) =>
    items.map((current, i) => (i === index ? item : current));

  return (
    <>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              {headers.map((header, column) => (
                <th key={column} scope="col">
                  <div className={styles.cell}>
                    <LocalizedTextInput
                      id={`${id}-header-${column}`}
                      labelText={t('columnHeader', 'Column {{number}} header', { number: column + 1 })}
                      value={header}
                      onChange={(text) => onChange({ ...table, headers: replaced(headers, column, text) })}
                    />
                    <IconButton
                      kind="ghost"
                      size="sm"
                      label={t('removeColumn', 'Remove column {{number}}', { number: column + 1 })}
                      disabled={headers.length === 1}
                      onClick={() =>
                        onChange({
                          ...table,
                          headers: without(headers, column),
                          rows: rows.map((row) => without(row, column)),
                        })
                      }
                    >
                      <TrashCanIcon size={16} />
                    </IconButton>
                  </div>
                </th>
              ))}
              <td />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {headers.map((_, column) => (
                  <td key={column}>
                    <LocalizedTextInput
                      id={`${id}-cell-${rowIndex}-${column}`}
                      labelText={t('tableCell', 'Row {{row}}, column {{column}}', {
                        row: rowIndex + 1,
                        column: column + 1,
                      })}
                      value={row[column]}
                      onChange={(text) =>
                        onChange({ ...table, rows: replaced(rows, rowIndex, replaced(row, column, text)) })
                      }
                    />
                  </td>
                ))}
                <td>
                  <IconButton
                    kind="ghost"
                    size="sm"
                    label={t('removeRow', 'Remove row {{number}}', { number: rowIndex + 1 })}
                    onClick={() => onChange({ ...table, rows: without(rows, rowIndex) })}
                  >
                    <TrashCanIcon size={16} />
                  </IconButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={AddIcon}
          onClick={() =>
            onChange({ ...table, headers: [...headers, {}], rows: rows.map((row) => [...row, {} as LocalizedText]) })
          }
        >
          {t('addColumn', 'Add column')}
        </Button>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={AddIcon}
          onClick={() => onChange({ ...table, rows: [...rows, headers.map(() => ({}))] })}
        >
          {t('addRow', 'Add row')}
        </Button>
      </div>
    </>
  );
};

export default TableEditor;
