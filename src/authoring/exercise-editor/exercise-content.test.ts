import { describe, expect, it } from 'vitest';
import { type EditableExercise } from '../authoring.resource';
import { getPreviewContent, hasEnglishTexts } from './exercise-content';

const text = (en: string) => ({ en });

const ordering = (ids: Array<string>): EditableExercise => ({
  names: text('Steps'),
  exerciseType: 'ORDERING',
  content: { instructions: text('Order them'), items: ids.map((id) => ({ id, text: text(`Step ${id}`) })) },
  validation: { correctOrder: ['1', '2', '3', '4'] },
});

const matching = (rightIds: Array<string>): EditableExercise => ({
  names: text('Pairs'),
  exerciseType: 'MATCHING',
  content: {
    instructions: text('Match them'),
    leftItems: ['1', '2', '3'].map((id) => ({ id, text: text(`Left ${id}`) })),
    rightItems: rightIds.map((id) => ({ id, text: text(`Right ${id}`) })),
  },
  validation: { correctMatches: { '1': 'a', '2': 'b', '3': 'c' } },
});

describe('getPreviewContent', () => {
  it('shows a saved ordering exercise in its saved order, with the edited texts', () => {
    const saved = ordering(['3', '1', '4', '2']);
    const draft = ordering(['1', '2', '3', '4']);
    (draft.content as { items: Array<{ id: string; text: { en: string } }> }).items[0].text = text('Edited');

    const items = (getPreviewContent(draft, saved) as { items: Array<{ id: string; text: { en: string } }> }).items;

    expect(items.map((item) => item.id)).toEqual(['3', '1', '4', '2']);
    expect(items[1].text).toEqual(text('Edited'));
  });

  it('puts no item of a changed ordering exercise in its answer position', () => {
    for (let run = 0; run < 50; run++) {
      const items = (getPreviewContent(ordering(['1', '2', '3', '4']), undefined) as { items: Array<{ id: string }> })
        .items;
      expect(items.map((item) => item.id).sort()).toEqual(['1', '2', '3', '4']);
      items.forEach((item, index) => expect(item.id).not.toBe(String(index + 1)));
    }
  });

  it('shows a saved matching exercise in its saved order, and puts no right item of a changed one beside its match', () => {
    const saved = matching(['c', 'a', 'b']);
    expect(
      (getPreviewContent(matching(['a', 'b', 'c']), saved) as { rightItems: Array<{ id: string }> }).rightItems.map(
        (item) => item.id,
      ),
    ).toEqual(['c', 'a', 'b']);

    for (let run = 0; run < 50; run++) {
      const rightIds = (
        getPreviewContent(matching(['a', 'b', 'c', 'd']), saved) as { rightItems: Array<{ id: string }> }
      ).rightItems.map((item) => item.id);
      expect([...rightIds].sort()).toEqual(['a', 'b', 'c', 'd']);
      ['a', 'b', 'c'].forEach((match, row) => expect(rightIds[row]).not.toBe(match));
    }
  });
});

describe('hasEnglishTexts', () => {
  const form = (pageLabel: Record<string, string>, conceptName: Record<string, string>): EditableExercise => ({
    names: text('Vitals form'),
    exerciseType: 'FORM_CREATION',
    content: {
      requirements: {
        name: text('Vitals'),
        description: text('Records vitals'),
        version: '1.0',
        encounterType: 'Vitals',
        pages: [
          {
            label: pageLabel,
            sections: [
              {
                label: text('Signs'),
                questions: [
                  {
                    id: text('weight'),
                    label: text('Weight'),
                    type: 'obs',
                    questionOptions: { rendering: 'number', concept: { id: '', name: conceptName }, min: '', max: '' },
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  });

  it('requires the title of a form page, which the grader finds the page by, and lets a concept name stay empty', () => {
    expect(hasEnglishTexts(form(text('Page 1'), { en: '' }))).toBe(true);
    expect(hasEnglishTexts(form({}, { en: '' }))).toBe(false);
    expect(hasEnglishTexts(form(text('Page 1'), { en: '', fr: 'Poids' }))).toBe(false);
  });
});
