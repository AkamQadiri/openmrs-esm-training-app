import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowDownIcon, ArrowUpIcon } from '@openmrs/esm-framework';
import { type OrderingContent, type OrderingResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText, shuffle } from '../../../utils/helpers';
import styles from './ordering.scss';

interface OrderingProps {
  content: OrderingContent;
  onResponseChange: (response: OrderingResponse) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: OrderingResponse;
  readOnly?: boolean;
}

const Ordering: React.FC<OrderingProps> = ({ content, onResponseChange, initialResponse, readOnly = false }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const [order, setOrder] = useState(() => {
    const itemIds = content.items.map((item) => item.id);
    if (!initialResponse) {
      return shuffle(itemIds);
    }
    // Items removed from the exercise since the answer was submitted are left out, and items added go last.
    const kept = initialResponse.order.filter((id) => itemIds.includes(id));
    return [...kept, ...itemIds.filter((id) => !kept.includes(id))];
  });

  // The moved item's button keeps the focus, or its other button once the item reaches the end, where the pressed one
  // is disabled. Moving the item in the page would otherwise drop the focus.
  const buttonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const itemText = (itemId: string) => content.items.find((candidate) => candidate.id === itemId)?.text;
  const textOf = (itemId: string) => getLocalizedText(language, itemText(itemId));

  useEffect(() => {
    if (focusTarget) {
      buttonRefs.current[focusTarget]?.focus();
      setFocusTarget(null);
    }
  }, [focusTarget]);

  // The shown order is already an answer, so it is reported before the student moves anything.
  useEffect(() => {
    onResponseChange({ order });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const move = (index: number, direction: 'up' | 'down') => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;
    const newOrder = [...order];
    [newOrder[index], newOrder[newIndex]] = [newOrder[newIndex], newOrder[index]];
    setOrder(newOrder);
    onResponseChange({ order: newOrder });
    const isAtEnd = newIndex === 0 || newIndex === order.length - 1;
    const focusedDirection = isAtEnd ? (direction === 'up' ? 'down' : 'up') : direction;
    setFocusTarget(`${order[index]}-${focusedDirection}`);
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
            <li key={itemId} className={styles.orderItem}>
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
                ref={(element: HTMLButtonElement | null) => (buttonRefs.current[`${itemId}-up`] = element)}
                onClick={() => move(index, 'up')}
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
                ref={(element: HTMLButtonElement | null) => (buttonRefs.current[`${itemId}-down`] = element)}
                onClick={() => move(index, 'down')}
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
