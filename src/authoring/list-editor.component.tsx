import React, { useEffect, useRef } from 'react';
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
  /** Tells that the remove button removed an item, such as to offer to undo it. */
  onItemRemoved?: (item: T, index: number) => void;
  /** Edits one item. */
  children: (item: T, onItemChange: (item: T) => void, index: number) => React.ReactNode;
}

/** A list whose items can be edited, moved, removed and added to. */
function ListEditor<T>({
  items,
  onChange,
  createItem,
  addLabel,
  itemLabel,
  onItemRemoved,
  children,
}: ListEditorProps<T>) {
  const { t } = useTranslation();
  // Keys move with their items, so that a moved item keeps the focus on its fields and buttons. When items are added
  // or removed outside the editor, the items still there are found by identity and keep their keys.
  const nextKey = useRef(0);
  const keys = useRef<number[]>([]);
  const keyedItems = useRef<T[]>([]);
  if (keys.current.length !== items.length) {
    const previousItems = keyedItems.current;
    const previousKeys = keys.current;
    const reused = new Set<number>();
    keys.current = items.map((item) => {
      const previousIndex = previousItems.findIndex((previous, index) => previous === item && !reused.has(index));
      if (previousIndex === -1) {
        return nextKey.current++;
      }
      reused.add(previousIndex);
      return previousKeys[previousIndex];
    });
  }
  keyedItems.current = items;

  // Where the focus goes once a change shows. The buttons of a moved item keep it, as its key moves with it, except a
  // button that the move disabled at the end of the list.
  const list = useRef<HTMLOListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});
  const focusAfterChange = useRef<() => void>(null);
  useEffect(() => {
    focusAfterChange.current?.();
    focusAfterChange.current = null;
  });

  const replace = (index: number, item: T) => onChange(items.map((current, i) => (i === index ? item : current)));
  const move = (index: number, offset: number) => {
    const key = keys.current[index];
    focusAfterChange.current = () => {
      const pressed = buttons.current[`${key}-${offset < 0 ? 'up' : 'down'}`];
      if (pressed?.disabled) {
        buttons.current[`${key}-${offset < 0 ? 'down' : 'up'}`]?.focus();
      }
    };
    const moved = [...items];
    [moved[index], moved[index + offset]] = [moved[index + offset], moved[index]];
    const movedKeys = [...keys.current];
    [movedKeys[index], movedKeys[index + offset]] = [movedKeys[index + offset], movedKeys[index]];
    keys.current = movedKeys;
    onChange(moved);
  };
  // The item that takes the removed one's place, or else the one before it, takes the focus to its remove button.
  const remove = (index: number) => {
    keys.current = keys.current.filter((_, i) => i !== index);
    focusAfterChange.current = () => {
      const key = keys.current[Math.min(index, keys.current.length - 1)];
      (key !== undefined ? buttons.current[`${key}-remove`] : addButton.current)?.focus();
    };
    onChange(items.filter((_, i) => i !== index));
    onItemRemoved?.(items[index], index);
  };
  // An added item takes the focus to its first field, where the author goes on to fill it in.
  const add = (item: T) => {
    focusAfterChange.current = () =>
      list.current?.lastElementChild?.querySelector<HTMLElement>('input, textarea, select')?.focus();
    keys.current = [...keys.current, nextKey.current++];
    onChange([...items, item]);
  };

  return (
    <>
      {items.length > 0 && (
        <ol ref={list} className={styles.list}>
          {items.map((item, index) => (
            <li key={keys.current[index]} className={styles.item}>
              <div className={styles.fields}>{children(item, (changed) => replace(index, changed), index)}</div>
              <IconButton
                kind="ghost"
                size="sm"
                label={t('moveUpItem', 'Move {{item}} up', {
                  item: itemLabel(index),
                  interpolation: { escapeValue: false },
                })}
                ref={(button: HTMLButtonElement | null) => (buttons.current[`${keys.current[index]}-up`] = button)}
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
                ref={(button: HTMLButtonElement | null) => (buttons.current[`${keys.current[index]}-down`] = button)}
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
                ref={(button: HTMLButtonElement | null) => (buttons.current[`${keys.current[index]}-remove`] = button)}
                onClick={() => remove(index)}
              >
                <TrashCanIcon size={16} />
              </IconButton>
            </li>
          ))}
        </ol>
      )}
      {createItem && (
        <Button
          ref={addButton}
          className={styles.addButton}
          kind="ghost"
          size="sm"
          renderIcon={AddIcon}
          onClick={() => add(createItem())}
        >
          {addLabel}
        </Button>
      )}
    </>
  );
}

export default ListEditor;
