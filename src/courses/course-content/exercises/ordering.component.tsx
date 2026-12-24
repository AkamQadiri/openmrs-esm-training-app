import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowDownIcon, ArrowUpIcon } from '@openmrs/esm-framework';
import { type OrderingContent, type OrderingResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText } from '../../../utils/helpers';
import styles from './ordering.scss';

interface OrderingProps {
  content: OrderingContent;
  onResponseChange: (response: OrderingResponse) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: OrderingResponse;
  readOnly?: boolean;
}

const Ordering: React.FC<OrderingProps> = ({ content, onResponseChange, initialResponse, readOnly = false }) => {
  const { t, i18n } = useTranslation();
  const language = useContentLanguage();
  // The tooltips reach back from the end of the row, where the buttons are, so that a long item's name stays on the
  // page. Carbon aligns them by the physical side.
  const tooltipAlignment = i18n.dir() === 'rtl' ? 'start' : 'end';
  const languageOf = useTextLanguageAttributes();
  const [order, setOrder] = useState(() => {
    const itemIds = content.items.map((item) => item.id);
    // The server stores the items out of the right order, which a shuffle here could put back.
    if (!initialResponse) {
      return itemIds;
    }
    // Items removed from the exercise since the answer was submitted are left out, and items added go last.
    const kept = initialResponse.order.filter((id) => itemIds.includes(id));
    return [...kept, ...itemIds.filter((id) => !kept.includes(id))];
  });

  // Moving an item in the page would drop the focus. After a key press the moved item's button keeps it, or its other
  // button once the item reaches the end, where the pressed one is disabled. After a click the item itself takes it,
  // since a focused button shows its tooltip, which beside the one under the mouse would make two.
  const focusables = useRef<Record<string, HTMLElement | null>>({});
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const itemText = (itemId: string) => content.items.find((candidate) => candidate.id === itemId)?.text;
  const textOf = (itemId: string) => getLocalizedText(language, itemText(itemId));

  useEffect(() => {
    if (focusTarget) {
      focusables.current[focusTarget]?.focus();
      setFocusTarget(null);
    }
  }, [focusTarget]);

  // The server puts no item in its right place, so its order becomes an answer only with the first move.
  useEffect(() => {
    if (initialResponse) {
      onResponseChange({ order });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = (index: number, direction: 'up' | 'down', byKeyboard: boolean) => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    const newOrder = [...order];
    [newOrder[index], newOrder[newIndex]] = [newOrder[newIndex], newOrder[index]];
    setOrder(newOrder);
    onResponseChange({ order: newOrder });
    const isAtEnd = newIndex === 0 || newIndex === order.length - 1;
    const focusedDirection = isAtEnd ? (direction === 'up' ? 'down' : 'up') : direction;
    setFocusTarget(byKeyboard ? `${order[index]}-${focusedDirection}` : order[index]);
    setAnnouncement(
      t('itemMoved', '{{item}} moved to position {{position}} of {{total}}', {
        item: textOf(order[index]),
        position: newIndex + 1,
        total: order.length,
        interpolation: { escapeValue: false },
      }),
    );
  };

  return (
    <>
      <ol className={styles.itemsList}>
        {order.map((itemId, index) => {
          const text = textOf(itemId);

          return (
            <li
              key={itemId}
              className={styles.orderItem}
              tabIndex={-1}
              ref={(element) => (focusables.current[itemId] = element)}
            >
              <span className={styles.itemText} {...languageOf(itemText(itemId))}>
                {text}
              </span>
              <Button
                kind="ghost"
                size="sm"
                renderIcon={(props) => <ArrowUpIcon size={16} {...props} />}
                iconDescription={t('moveUpItem', 'Move {{item}} up', {
                  item: text,
                  interpolation: { escapeValue: false },
                })}
                hasIconOnly
                tooltipAlignment={tooltipAlignment}
                ref={(element: HTMLButtonElement | null) => (focusables.current[`${itemId}-up`] = element)}
                // A click by the keyboard has no mouse clicks to count.
                onClick={(event) => move(index, 'up', event.detail === 0)}
                disabled={readOnly || index === 0}
              />
              <Button
                kind="ghost"
                size="sm"
                renderIcon={(props) => <ArrowDownIcon size={16} {...props} />}
                iconDescription={t('moveDownItem', 'Move {{item}} down', {
                  item: text,
                  interpolation: { escapeValue: false },
                })}
                hasIconOnly
                tooltipAlignment={tooltipAlignment}
                ref={(element: HTMLButtonElement | null) => (focusables.current[`${itemId}-down`] = element)}
                onClick={(event) => move(index, 'down', event.detail === 0)}
                disabled={readOnly || index === order.length - 1}
              />
            </li>
          );
        })}
      </ol>
      <p className="cds--visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </>
  );
};

export default Ordering;
