import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentLanguage } from '../../../utils/content-language';
import { Button } from '@carbon/react';
import { ArrowDownIcon, ArrowUpIcon } from '@openmrs/esm-framework';
import { type OrderingContent, type OrderingResponse } from '../../../types';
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
  const [order, setOrder] = useState(() => {
    const itemIds = content.items.map((item) => item.id);
    if (!initialResponse) {
      return shuffle(itemIds);
    }
    // Items removed from the exercise since the answer was submitted are left out, and items added go last.
    const kept = initialResponse.order.filter((id) => itemIds.includes(id));
    return [...kept, ...itemIds.filter((id) => !kept.includes(id))];
  });

  // The shown order is already an answer, so it is reported before the student moves anything.
  useEffect(() => {
    onResponseChange({ order });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const swap = (index: number, otherIndex: number) => {
    const newOrder = [...order];
    [newOrder[index], newOrder[otherIndex]] = [newOrder[otherIndex], newOrder[index]];
    setOrder(newOrder);
    onResponseChange({ order: newOrder });
  };

  return (
    <ol className={styles.itemsList}>
      {order.map((itemId, index) => {
        const text = getLocalizedText(language, content.items.find((candidate) => candidate.id === itemId)?.text);

        return (
          <li key={itemId} className={styles.orderItem}>
            <span className={styles.itemText}>{text}</span>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={(props) => <ArrowUpIcon size={16} {...props} />}
              iconDescription={t('moveUpItem', 'Move {{item}} up', {
                item: text,
                interpolation: { escapeValue: false },
              })}
              hasIconOnly
              onClick={() => swap(index, index - 1)}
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
              onClick={() => swap(index, index + 1)}
              disabled={readOnly || index === order.length - 1}
            />
          </li>
        );
      })}
    </ol>
  );
};

export default Ordering;
