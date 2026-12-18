import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '@carbon/react';
import { AddIcon, ArrowDownIcon, ArrowUpIcon, TrashCanIcon } from '@openmrs/esm-framework';
import styles from './list-editor.scss';

interface ListEditorProps<T> {
  items: T[];
  onChange: (items: T[]) => void;
  /** Makes the item that the add button adds. Without it and addLabel there is no add button. */
  createItem?: () => T;
  addLabel?: string;
  /** Names an item for the buttons that move or remove it, such as "Option 2". */
  itemLabel: (index: number) => string;
  /** Edits one item. */
  children: (item: T, onItemChange: (item: T) => void, index: number) => React.ReactNode;
}

/** A list whose items can be edited, moved, removed and added to. */
function ListEditor<T>({ items, onChange, createItem, addLabel, itemLabel, children }: ListEditorProps<T>) {
  const { t } = useTranslation();

  const replace = (index: number, item: T) => onChange(items.map((current, i) => (i === index ? item : current)));
  const move = (index: number, offset: number) => {
    const moved = [...items];
    [moved[index], moved[index + offset]] = [moved[index + offset], moved[index]];
    onChange(moved);
  };

  return (
    <>
      {items.length > 0 && (
        <ol className={styles.list}>
          {items.map((item, index) => (
            <li key={index} className={styles.item}>
              <div className={styles.fields}>{children(item, (changed) => replace(index, changed), index)}</div>
              <IconButton
                kind="ghost"
                size="sm"
                label={t('moveUpItem', 'Move {{item}} up', {
                  item: itemLabel(index),
                  interpolation: { escapeValue: false },
                })}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUpIcon size={16} />
              </IconButton>
              <IconButton
                kind="ghost"
                size="sm"
                label={t('moveDownItem', 'Move {{item}} down', {
                  item: itemLabel(index),
                  interpolation: { escapeValue: false },
                })}
                disabled={index === items.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDownIcon size={16} />
              </IconButton>
              <IconButton
                kind="ghost"
                size="sm"
                label={t('removeItem', 'Remove {{item}}', {
                  item: itemLabel(index),
                  interpolation: { escapeValue: false },
                })}
                onClick={() => onChange(items.filter((_, i) => i !== index))}
              >
                <TrashCanIcon size={16} />
              </IconButton>
            </li>
          ))}
        </ol>
      )}
      {createItem && (
        <Button kind="ghost" size="sm" renderIcon={AddIcon} onClick={() => onChange([...items, createItem()])}>
          {addLabel}
        </Button>
      )}
    </>
  );
}

export default ListEditor;
