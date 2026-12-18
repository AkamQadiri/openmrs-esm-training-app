import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@carbon/react';
import { ArrowDownIcon, ArrowUpIcon } from '@openmrs/esm-framework';
import { type OrderingContent, type OrderingResponse } from '../../../types';
import { getLocalizedText, shuffle } from '../../../utils/helpers';
import styles from './ordering.scss';

interface OrderingProps {
  content: OrderingContent;
  onResponseChange: (response: OrderingResponse) => void;
  /** The answer the student submitted, shown once the exercise is finished. */
  submittedResponse?: OrderingResponse;
  readOnly?: boolean;
}

const Ordering: React.FC<OrderingProps> = ({ content, onResponseChange, submittedResponse, readOnly = false }) => {
  const { t, i18n } = useTranslation();
  const [order, setOrder] = useState(() => {
    const itemIds = content.items.map((item) => item.id);
    // Items removed from the exercise since the answer was submitted are left out.
    return submittedResponse ? submittedResponse.order.filter((id) => itemIds.includes(id)) : shuffle(itemIds);
  });

  // The shown order is already an answer, so it is reported before the student moves anything.
  useEffect(() => {
    onResponseChange({ order });
  }, [order, onResponseChange]);

  const swap = (index: number, otherIndex: number) => {
    const newOrder = [...order];
    [newOrder[index], newOrder[otherIndex]] = [newOrder[otherIndex], newOrder[index]];
    setOrder(newOrder);
  };

  return (
    <ol className={styles.itemsList}>
      {order.map((itemId, index) => {
        const item = content.items.find((candidate) => candidate.id === itemId);

        return (
          <li key={itemId} className={styles.orderItem}>
            <span className={styles.itemText}>{getLocalizedText(i18n.language, item?.text)}</span>
            <div className={styles.controls}>
              <Button
                kind="ghost"
                size="sm"
                renderIcon={(props) => <ArrowUpIcon size={16} {...props} />}
                iconDescription={t('moveUp', 'Move up')}
                hasIconOnly
                onClick={() => swap(index, index - 1)}
                disabled={readOnly || index === 0}
              />
              <Button
                kind="ghost"
                size="sm"
                renderIcon={(props) => <ArrowDownIcon size={16} {...props} />}
                iconDescription={t('moveDown', 'Move down')}
                hasIconOnly
                onClick={() => swap(index, index + 1)}
                disabled={readOnly || index === order.length - 1}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
};

export default Ordering;
