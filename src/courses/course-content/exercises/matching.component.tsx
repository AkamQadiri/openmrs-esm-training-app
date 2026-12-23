import React, { useState, useCallback, useRef, useEffect } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { type MatchingContent, type MatchingResponse } from '../../../types';
import { useContentLanguage, useTextLanguageAttributes } from '../../../utils/content-language';
import { getLocalizedText, isolate } from '../../../utils/helpers';
import styles from './matching.scss';

interface MatchingProps {
  content: MatchingContent;
  /** Receives the right item id matched to each left item id, or null until every left item is matched. */
  onResponseChange: (response: MatchingResponse | null) => void;
  /** The answer the student submitted last, which the inputs start from. */
  initialResponse?: MatchingResponse;
  readOnly?: boolean;
}

interface Position {
  x: number;
  y: number;
}

const Matching: React.FC<MatchingProps> = ({ content, onResponseChange, initialResponse, readOnly = false }) => {
  const { t, i18n } = useTranslation();
  const language = useContentLanguage();
  const languageOf = useTextLanguageAttributes();
  const [matches, setMatches] = useState<MatchingResponse>(() =>
    // Matches with items removed from the exercise since the answer was submitted are left out.
    Object.fromEntries(
      Object.entries(initialResponse ?? {}).filter(
        ([leftId, rightId]) =>
          content.leftItems.some((item) => item.id === leftId) &&
          content.rightItems.some((item) => item.id === rightId),
      ),
    ),
  );
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [itemPositions, setItemPositions] = useState<Record<string, Position>>({});

  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const containerRef = useRef<HTMLDivElement | null>(null);

  // The lines between matched items are drawn from the buttons' positions, which change with the layout.
  const updatePositions = useCallback(() => {
    if (!containerRef.current) return;

    const containerRect = containerRef.current.getBoundingClientRect();
    // The lines join the edges that face each other, which swap in right-to-left languages, where the columns swap.
    const rtl = getComputedStyle(containerRef.current).direction === 'rtl';
    const newPositions: Record<string, Position> = {};

    content.leftItems.forEach((item) => {
      const element = leftRefs.current[item.id];
      if (element) {
        const rect = element.getBoundingClientRect();
        newPositions[`left-${item.id}`] = {
          x: (rtl ? rect.left : rect.right) - containerRect.left,
          y: rect.top + rect.height / 2 - containerRect.top,
        };
      }
    });

    content.rightItems.forEach((item) => {
      const element = rightRefs.current[item.id];
      if (element) {
        const rect = element.getBoundingClientRect();
        newPositions[`right-${item.id}`] = {
          x: (rtl ? rect.right : rect.left) - containerRect.left,
          y: rect.top + rect.height / 2 - containerRect.top,
        };
      }
    });

    setItemPositions(newPositions);
  }, [content.leftItems, content.rightItems]);

  // The items move when the exercise's size changes, such as with the window's or when an item's text wraps. A change
  // of language can swap the columns' sides without resizing anything.
  useEffect(() => {
    updatePositions();
    const observer = new ResizeObserver(() => updatePositions());
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [updatePositions, i18n.language]);

  const reportMatches = (newMatches: MatchingResponse) => {
    const isComplete = Object.keys(newMatches).length === content.leftItems.length;
    onResponseChange(isComplete ? newMatches : null);
  };

  // A retry starts from the last answer, which can be submitted again unchanged.
  useEffect(() => {
    reportMatches(matches);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateMatches = (newMatches: MatchingResponse) => {
    setMatches(newMatches);
    setSelectedLeft(null);
    reportMatches(newMatches);
  };

  // A keyboard user is taken to where the next step is: from a selected left item to the first right item still free
  // (a right item can match several left items, or none), and from a match to the next left item still unmatched.
  const handleLeftClick = (itemId: string) => {
    if (matches[itemId]) {
      const remainingMatches = { ...matches };
      delete remainingMatches[itemId];
      updateMatches(remainingMatches);
    } else if (selectedLeft === itemId) {
      setSelectedLeft(null);
    } else {
      setSelectedLeft(itemId);
      const matchedIds = Object.values(matches);
      const firstFree = content.rightItems.find((item) => !matchedIds.includes(item.id)) ?? content.rightItems[0];
      rightRefs.current[firstFree?.id]?.focus();
    }
  };

  const handleRightClick = (itemId: string) => {
    if (!selectedLeft) {
      return;
    }
    const newMatches = { ...matches, [selectedLeft]: itemId };
    updateMatches(newMatches);
    const nextLeft = content.leftItems.find((item) => !newMatches[item.id]);
    leftRefs.current[(nextLeft ?? content.leftItems.find((item) => item.id === selectedLeft)).id]?.focus();
  };

  return (
    <>
      {!readOnly && (
        <p className={styles.howTo}>
          {t(
            'matchingHowTo',
            'Select an item in the first column, then its match in the second. An item in the second column can match more than one item in the first, or none. Select a matched item in the first column to undo the match.',
          )}
        </p>
      )}
      <div ref={containerRef} className={styles.matchingContainer}>
        <ul className={styles.leftColumn}>
          {content.leftItems.map((item) => {
            const matchedRightId = matches[item.id];
            const matchedRightItem = content.rightItems.find((rightItem) => rightItem.id === matchedRightId);

            return (
              <li key={item.id}>
                <button
                  ref={(element) => (leftRefs.current[item.id] = element)}
                  onClick={() => handleLeftClick(item.id)}
                  type="button"
                  disabled={readOnly}
                  aria-pressed={selectedLeft === item.id}
                  {...languageOf(item.text)}
                  className={classNames(styles.matchButton, {
                    [styles.matched]: matchedRightId,
                    [styles.selected]: selectedLeft === item.id,
                  })}
                >
                  {getLocalizedText(language, item.text)}
                  {matchedRightId && (
                    // In the page's language, which the item's text may not be in.
                    <span className="cds--visually-hidden" lang={i18n.language} dir={i18n.dir()}>
                      {t('matchedWith', 'Matched with {{item}}', {
                        item: isolate(getLocalizedText(language, matchedRightItem?.text)),
                        interpolation: { escapeValue: false },
                      })}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <svg className={styles.connectionsSvg} aria-hidden="true">
          {Object.entries(matches).map(([leftId, rightId]) => {
            const start = itemPositions[`left-${leftId}`];
            const end = itemPositions[`right-${rightId}`];

            if (!start || !end) return null;

            return (
              <line
                key={`${leftId}-${rightId}`}
                x1={start.x}
                y1={start.y}
                x2={end.x}
                y2={end.y}
                className={styles.connectionLine}
              />
            );
          })}
        </svg>

        <ul className={styles.rightColumn}>
          {/* In the order the server stores them, which puts none beside its match. */}
          {content.rightItems.map((item) => {
            const isMatched = Object.values(matches).includes(item.id);

            return (
              <li key={item.id}>
                <button
                  ref={(element) => (rightRefs.current[item.id] = element)}
                  onClick={() => handleRightClick(item.id)}
                  disabled={readOnly}
                  // Still in the tab order while no left item is selected, so the student can read the matches first.
                  aria-disabled={!readOnly && !selectedLeft}
                  type="button"
                  className={classNames(styles.matchButton, { [styles.matched]: isMatched })}
                  {...languageOf(item.text)}
                >
                  {getLocalizedText(language, item.text)}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
};

export default Matching;
