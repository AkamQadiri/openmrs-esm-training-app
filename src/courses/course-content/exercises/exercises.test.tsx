import React from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import {
  type ConceptCreationContent,
  type FillInBlankContent,
  type FormCreationContent,
  type MatchingContent,
  type MultipleChoiceContent,
  type OrderingContent,
  type Question,
  type TrueFalseContent,
} from '../../../types';
import ConceptCreation from './concept-creation.component';
import CorrectAnswer from './correct-answer.component';
import FillInBlank from './fill-in-blank.component';
import FormCreation from './form-creation.component';
import Matching from './matching.component';
import MultipleChoice from './multiple-choice.component';
import Ordering from './ordering.component';
import { type SingleQuestion } from './question-inputs.component';
import RequirementField from './requirement-field.component';
import TrueFalse from './true-false.component';

const orderingContent: OrderingContent = {
  items: [
    { id: '1', text: { en: 'Register the patient' } },
    { id: '2', text: { en: 'Start a visit' } },
    { id: '3', text: { en: 'Record vitals' } },
  ],
};

const matchingContent: MatchingContent = {
  leftItems: [
    { id: 'name', text: { en: 'Given name' } },
    { id: 'birth', text: { en: 'Date of birth' } },
    { id: 'phone', text: { en: 'Phone' } },
  ],
  rightItems: [
    { id: 'amina', text: { en: 'Amina' } },
    { id: 'date', text: { en: '12 March 1990' } },
    { id: 'number', text: { en: '+234 803 555 0199' } },
  ],
};

const trueFalseContent: TrueFalseContent = { statement: { en: 'OpenMRS is open source.' } };

const fillInBlankContent: FillInBlankContent = {
  text: { en: '{1} is written in {2}.' },
  options: [{ en: 'OpenMRS' }, { en: 'Java' }, { en: 'Python' }],
};

const multipleChoiceContent: MultipleChoiceContent = {
  question: { en: 'Who can register a patient?' },
  options: [
    { id: 'a', text: { en: 'A clerk' } },
    { id: 'b', text: { en: 'Anyone with the privilege' } },
  ],
};

// A retry starts from the last answer, which the student can submit again without changing it.
describe('the answer a retry starts from', () => {
  it.each<[string, React.ReactElement, unknown]>([
    [
      'multiple choice',
      <MultipleChoice
        shuffleSeed="attempt"
        content={multipleChoiceContent}
        onResponseChange={vi.fn()}
        initialResponse={{ selectedOptions: ['b'] }}
      />,
      { selectedOptions: ['b'] },
    ],
    [
      'true/false',
      <TrueFalse content={trueFalseContent} onResponseChange={vi.fn()} initialResponse={{ answer: false }} />,
      { answer: false },
    ],
    [
      'fill in blank',
      <FillInBlank
        content={fillInBlankContent}
        onResponseChange={vi.fn()}
        initialResponse={{ 1: 'OpenMRS', 2: 'Java' }}
      />,
      { 1: 'OpenMRS', 2: 'Java' },
    ],
    [
      'matching',
      <Matching
        content={matchingContent}
        onResponseChange={vi.fn()}
        initialResponse={{ name: 'amina', birth: 'date', phone: 'number' }}
      />,
      { name: 'amina', birth: 'date', phone: 'number' },
    ],
    [
      'ordering',
      <Ordering content={orderingContent} onResponseChange={vi.fn()} initialResponse={{ order: ['3', '1', '2'] }} />,
      { order: ['3', '1', '2'] },
    ],
  ])('is reported for %s', (_, element, response) => {
    const onResponseChange = vi.fn();
    render(React.cloneElement(element, { onResponseChange }));

    expect(onResponseChange).toHaveBeenLastCalledWith(response, true);
  });

  it('is empty when the author has changed the question so that the answer no longer fits', () => {
    const onResponseChange = vi.fn();
    render(
      <>
        <MultipleChoice
          shuffleSeed="attempt"
          content={multipleChoiceContent}
          onResponseChange={onResponseChange}
          initialResponse={{ selectedOptions: ['a', 'b'] }}
        />
        <TrueFalse
          content={trueFalseContent}
          onResponseChange={onResponseChange}
          initialResponse={{ selectedOptions: ['a'] } as never}
        />
        <Ordering content={orderingContent} onResponseChange={onResponseChange} initialResponse={{ order: ['old'] }} />
      </>,
    );

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).not.toBeChecked();
    }
    expect(onResponseChange).not.toHaveBeenCalled();
  });

  it('leaves out an option that is no longer in the exercise', () => {
    const onResponseChange = vi.fn();
    render(
      <MultipleChoice
        shuffleSeed="attempt"
        content={multipleChoiceContent}
        onResponseChange={onResponseChange}
        initialResponse={{ selectedOptions: ['removed'] }}
      />,
    );

    expect(onResponseChange).not.toHaveBeenCalled();
    expect(screen.getAllByRole('radio').some((radio: HTMLInputElement) => radio.checked)).toBe(false);
  });

  it('offers again an option chosen for a blank that is no longer in the exercise', () => {
    render(
      <FillInBlank
        content={fillInBlankContent}
        onResponseChange={vi.fn()}
        initialResponse={{ 1: 'OpenMRS', 2: 'Java', 3: 'Python' }}
      />,
    );

    expect(within(screen.getAllByRole('combobox')[1]).getByRole('option', { name: 'Python' })).toBeInTheDocument();
  });

  it('puts items added to an ordering exercise since then last', () => {
    const onResponseChange = vi.fn();
    render(
      <Ordering
        content={orderingContent}
        onResponseChange={onResponseChange}
        initialResponse={{ order: ['2', '1'] }}
      />,
    );

    expect(onResponseChange).toHaveBeenLastCalledWith({ order: ['2', '1', '3'] }, true);
  });
});

describe('CorrectAnswer', () => {
  const questionOf = (type: Question['type'], content: object) => ({ type, content }) as SingleQuestion;

  it('names the right option of a multiple choice question', () => {
    render(
      <CorrectAnswer
        question={questionOf('MULTIPLE_CHOICE', multipleChoiceContent)}
        answer={{ selectedOptions: ['b'] }}
      />,
    );

    expect(screen.getByText('Anyone with the privilege')).toBeInTheDocument();
  });

  it('fills each blank with its answer', () => {
    const { container } = render(
      <CorrectAnswer question={questionOf('FILL_IN_BLANK', fillInBlankContent)} answer={{ 1: 'OpenMRS', 2: 'Java' }} />,
    );

    expect(container).toHaveTextContent('OpenMRS is written in Java.');
  });

  it('shows the option of an answer written in other case or with spaces around it', () => {
    const { container } = render(
      <CorrectAnswer
        question={questionOf('FILL_IN_BLANK', fillInBlankContent)}
        answer={{ 1: 'openmrs ', 2: 'JAVA' }}
      />,
    );

    expect(container).toHaveTextContent('OpenMRS is written in Java.');
  });

  it('pairs each item with its match', () => {
    render(
      <CorrectAnswer
        question={questionOf('MATCHING', matchingContent)}
        answer={{ name: 'amina', birth: 'date', phone: 'number' }}
      />,
    );

    const terms = screen
      .getAllByRole('term')
      .map((term) => `${term.textContent}=${term.nextElementSibling.textContent}`);
    expect(terms).toEqual(['Given name=Amina', 'Date of birth=12 March 1990', 'Phone=+234 803 555 0199']);
  });

  it('lists the items in the right order', () => {
    render(<CorrectAnswer question={questionOf('ORDERING', orderingContent)} answer={{ order: ['2', '1', '3'] }} />);

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Start a visit',
      'Register the patient',
      'Record vitals',
    ]);
  });
});

describe('Ordering', () => {
  const shownItems = () =>
    screen.getAllByText(/Register the patient|Start a visit|Record vitals/).map((item) => item.textContent);

  // The server stores the items out of the right order; a shuffle here could put them back in it.
  it('shows the items in the order the server gives', () => {
    const onResponseChange = vi.fn();
    render(<Ordering content={orderingContent} onResponseChange={onResponseChange} />);

    expect(shownItems()).toEqual(['Register the patient', 'Start a visit', 'Record vitals']);
    // No item is in its right place yet, so the untouched order is not an answer to submit.
    expect(onResponseChange).not.toHaveBeenCalled();
  });

  it('reports the order the learner arranges', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<Ordering content={orderingContent} onResponseChange={onResponseChange} />);

    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} down' })[0]);

    expect(onResponseChange).toHaveBeenLastCalledWith({ order: ['2', '1', '3'] }, true);
  });

  it('shows the order the learner submitted', () => {
    render(
      <Ordering
        content={orderingContent}
        onResponseChange={vi.fn()}
        initialResponse={{ order: ['1', '2', '3'] }}
        readOnly
      />,
    );

    expect(shownItems()).toEqual(['Register the patient', 'Start a visit', 'Record vitals']);
  });

  it('keeps the first item from moving up and the last from moving down', () => {
    render(<Ordering content={orderingContent} onResponseChange={vi.fn()} />);

    expect(screen.getAllByRole('button', { name: 'Move {{item}} up' })[0]).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Move {{item}} down' })[2]).toBeDisabled();
  });

  it('keeps the focus on the button of an item moved by keyboard, on its other button once it reaches the end', async () => {
    const user = userEvent.setup();
    render(
      <Ordering content={orderingContent} initialResponse={{ order: ['1', '2', '3'] }} onResponseChange={vi.fn()} />,
    );

    screen.getAllByRole('button', { name: 'Move {{item}} down' })[0].focus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('button', { name: 'Move {{item}} down' })[1]).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('button', { name: 'Move {{item}} up' })[2]).toHaveFocus();
    expect(screen.getByText('{{item}} moved to position {{position}} of {{total}}')).toBeInTheDocument();
  });

  it('gives the focus to an item moved by a click, so that no button shows its tooltip', async () => {
    const user = userEvent.setup();
    render(
      <Ordering content={orderingContent} initialResponse={{ order: ['1', '2', '3'] }} onResponseChange={vi.fn()} />,
    );

    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} down' })[0]);
    expect(screen.getAllByRole('listitem')[1]).toHaveFocus();
  });
});

describe('Matching', () => {
  // The server stores the right items so that none sits beside its match; a shuffle here could undo that.
  it('shows the right-hand items in the order the server gives', () => {
    render(<Matching content={matchingContent} onResponseChange={vi.fn()} />);

    const rightColumn = screen.getAllByRole('list')[1];
    expect(
      within(rightColumn)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Amina', '12 March 1990', '+234 803 555 0199']);
  });

  it('shows the matches the learner submitted', () => {
    render(
      <Matching
        content={matchingContent}
        onResponseChange={vi.fn()}
        initialResponse={{ name: 'amina', birth: 'date', phone: 'number' }}
        readOnly
      />,
    );

    const leftColumn = screen.getAllByRole('list')[0];
    expect(within(leftColumn).getAllByRole('button', { name: /Matched with/ })).toHaveLength(3);
  });

  it('draws the lines again when the exercise changes size, not only when the window does', () => {
    let onResize: () => void;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          onResize = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <Matching
        content={matchingContent}
        onResponseChange={vi.fn()}
        initialResponse={{ name: 'amina', birth: 'date', phone: 'number' }}
        readOnly
      />,
    );
    // The lines are drawn for sighted users only, so no role finds them.
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    const line = container.querySelector('line');
    expect(line).toHaveAttribute('x1', '0');

    const bounds = vi
      .spyOn(HTMLButtonElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, 0, 120, 40));
    act(() => onResize());

    expect(line).toHaveAttribute('x1', '120');
    bounds.mockRestore();
    vi.unstubAllGlobals();
  });

  it('takes a keyboard user to the right items after a left one, and on to the next left item', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<Matching content={matchingContent} onResponseChange={onResponseChange} />);
    const [leftColumn, rightColumn] = screen.getAllByRole('list');
    const rightButtons = within(rightColumn).getAllByRole('button');
    expect(rightButtons[0]).toHaveAttribute('aria-disabled', 'true');
    expect(rightButtons[0]).toBeEnabled();

    await user.click(within(leftColumn).getAllByRole('button')[0]);
    expect(rightButtons[0]).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(within(leftColumn).getAllByRole('button')[1]).toHaveFocus();
    expect(rightButtons[0]).toHaveAttribute('aria-disabled', 'true');
    // A right item can match more than one left item.
    await user.click(within(leftColumn).getAllByRole('button')[1]);
    expect(rightButtons[1]).toHaveFocus();
    await user.click(rightButtons[0]);
    expect(within(leftColumn).getAllByRole('button', { name: /Matched with/ })).toHaveLength(2);
  });
});

describe('TrueFalse', () => {
  it('reports the chosen answer as a boolean', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<TrueFalse content={trueFalseContent} onResponseChange={onResponseChange} />);

    expect(screen.getByRole('heading', { name: 'OpenMRS is open source.' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'False' }));

    expect(onResponseChange).toHaveBeenLastCalledWith({ answer: false }, true);
  });

  it('shows the answer the learner submitted', () => {
    render(
      <TrueFalse content={trueFalseContent} onResponseChange={vi.fn()} initialResponse={{ answer: false }} readOnly />,
    );

    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
    // Marked as read-only for screen readers, not only styled so.
    expect(screen.getByRole('radiogroup')).toHaveAttribute('aria-readonly', 'true');
  });
});

describe('FillInBlank', () => {
  it('lets the learner reach each blank with the keyboard and choose an option for it', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<FillInBlank content={fillInBlankContent} onResponseChange={onResponseChange} />);
    const [firstBlank, secondBlank] = screen.getAllByRole('combobox');
    expect(screen.getByText(/is written in/)).toBeInTheDocument();
    expect(screen.queryByText('1')).not.toBeInTheDocument();

    await user.tab();
    expect(firstBlank).toHaveFocus();
    await user.selectOptions(firstBlank, 'OpenMRS');
    expect(onResponseChange).toHaveBeenLastCalledWith({ 1: 'OpenMRS' }, false);

    await user.tab();
    expect(secondBlank).toHaveFocus();
    await user.selectOptions(secondBlank, 'Java');
    expect(onResponseChange).toHaveBeenLastCalledWith({ 1: 'OpenMRS', 2: 'Java' }, true);
  });

  it('offers each option for one blank at most', async () => {
    const user = userEvent.setup();
    render(<FillInBlank content={fillInBlankContent} onResponseChange={vi.fn()} />);

    const [firstBlank, secondBlank] = screen.getAllByRole('combobox');
    await user.selectOptions(firstBlank, 'OpenMRS');

    expect(
      within(secondBlank)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['Choose an answer', 'Java', 'Python']);
  });

  it('shows the options the learner submitted', () => {
    render(
      <FillInBlank
        content={fillInBlankContent}
        onResponseChange={vi.fn()}
        initialResponse={{ 1: 'OpenMRS', 2: 'Java' }}
        readOnly
      />,
    );

    expect(
      screen.getAllByRole('combobox').map((blank: HTMLSelectElement) => blank.selectedOptions[0].textContent),
    ).toEqual(['OpenMRS', 'Java']);
  });

  it('keeps a read-only answer when the select changes', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(
      <FillInBlank
        content={fillInBlankContent}
        onResponseChange={onResponseChange}
        initialResponse={{ 1: 'OpenMRS', 2: 'Java' }}
        readOnly
      />,
    );

    await user.selectOptions(screen.getAllByRole('combobox')[1], 'Python');

    expect(onResponseChange).not.toHaveBeenCalledWith(expect.objectContaining({ 2: 'Python' }));
    expect((screen.getAllByRole('combobox')[1] as HTMLSelectElement).selectedOptions[0]).toHaveTextContent('Java');
  });
});

describe('the concept and form exercises', () => {
  const conceptContent = { requirements: { class: 'Test' } } as ConceptCreationContent;
  const formContent = {
    requirements: {
      name: { en: 'Intake' },
      description: { en: 'Intake form' },
      version: '1',
      encounterType: 'Visit',
      pages: [],
    },
  } as FormCreationContent;

  it('open the page to work in in a new tab, until the answer is submitted', () => {
    vi.mocked(useSession).mockReturnValue({ user: { username: 'nadia' } } as ReturnType<typeof useSession>);
    const { rerender } = render(<ConceptCreation content={conceptContent} onResponseChange={vi.fn()} />);
    expect(screen.getByRole('link', { name: 'Add the concept in a new tab' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/dictionary\/concept\.form$/),
    );
    rerender(<ConceptCreation content={conceptContent} onResponseChange={vi.fn()} readOnly />);
    expect(screen.queryByRole('link', { name: 'Add the concept in a new tab' })).not.toBeInTheDocument();

    render(<FormCreation content={formContent} onResponseChange={vi.fn()} />);
    const formBuilder = screen.getByRole('link', { name: 'Build the form in a new tab' });
    expect(formBuilder).toHaveAttribute('href', expect.stringMatching(/\/form-builder\/new$/));
    expect(formBuilder).toHaveAttribute('target', '_blank');
  });

  it('say that the concept page may ask for a new password first, only to a user who must change theirs', () => {
    const note = /asks you to change your password/;
    const withPassword = (forcePassword: string) =>
      vi.mocked(useSession).mockReturnValue({
        user: { username: 'nadia', userProperties: { forcePassword } },
      } as unknown as ReturnType<typeof useSession>);
    withPassword('false');
    const { rerender } = render(<ConceptCreation content={conceptContent} onResponseChange={vi.fn()} />);
    expect(screen.queryByText(note)).not.toBeInTheDocument();
    withPassword('true');
    rerender(<ConceptCreation content={conceptContent} onResponseChange={vi.fn()} />);
    expect(screen.getByText(note)).toBeInTheDocument();
  });

  it('ask a user without a username, such as the admin account, to add their system ID to the names', () => {
    vi.mocked(useSession).mockReturnValue({ user: { username: '', systemId: 'admin' } } as ReturnType<
      typeof useSession
    >);
    render(
      <ConceptCreation
        content={{ requirements: { name: { primary: { en: 'Weight' } } } } as ConceptCreationContent}
        onResponseChange={vi.fn()}
      />,
    );
    render(<FormCreation content={formContent} onResponseChange={vi.fn()} />);

    expect(screen.getByText('Weight - admin')).toBeInTheDocument();
    expect(screen.getByText('Intake - admin')).toBeInTheDocument();
  });

  it('show the limits of a numeric concept with the decimal separator that the concept page takes', () => {
    vi.mocked(useSession).mockReturnValue({ user: { username: 'nadia' } } as ReturnType<typeof useSession>);
    render(
      <ConceptCreation
        content={
          {
            requirements: { datatype: 'Numeric', numericProperties: { hiNormal: 17.8, lowNormal: 12 } },
          } as ConceptCreationContent
        }
        onResponseChange={vi.fn()}
        decimalSeparator=","
      />,
    );

    expect(screen.getByText('17,8')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('show the name of the concept a question must use, or else its uuid, or nothing without either', () => {
    vi.mocked(useSession).mockReturnValue({ user: { username: 'nadia' } } as ReturnType<typeof useSession>);
    const getConcept = (id: string, name: string) => {
      const question = { id: {}, label: {}, questionOptions: { concept: { id, name: { en: name } } } };
      const pages = [{ label: {}, sections: [{ label: {}, questions: [question] }] }];
      const { unmount } = render(
        <FormCreation
          content={{ requirements: { ...formContent.requirements, pages } } as unknown as FormCreationContent}
          onResponseChange={vi.fn()}
        />,
      );
      const index = screen.getAllByRole('term').findIndex((term) => term.textContent === 'Concept');
      const concept = index < 0 ? undefined : screen.getAllByRole('definition')[index].textContent;
      unmount();
      return concept;
    };

    expect(getConcept('CIEL:5089', 'Weight (kg)')).toContain('Weight (kg)');
    expect(getConcept('', 'Weight (kg)')).toContain('Weight (kg)');
    expect(getConcept('CIEL:5089', '')).toContain('CIEL:5089');
    expect(getConcept('', '')).toBeUndefined();
  });

  it('show a yes-or-no requirement left out as no, which is graded too', () => {
    vi.mocked(useSession).mockReturnValue({ user: { username: 'nadia' } } as ReturnType<typeof useSession>);
    const pages = [{ label: { en: 'Visit' }, sections: [{ label: { en: 'Vitals' }, questions: [] }] }];
    render(
      <FormCreation
        content={{ requirements: { ...formContent.requirements, pages } } as FormCreationContent}
        onResponseChange={vi.fn()}
      />,
    );

    const requirements = Object.fromEntries(
      screen
        .getAllByRole('term')
        .map((term, index) => [term.textContent, screen.getAllByRole('definition')[index].textContent]),
    );
    expect(requirements).toMatchObject({ 'Keep section expanded': 'No', Published: 'No' });
    expect(screen.getByText('Leave anything not listed here empty.')).toBeInTheDocument();
  });
});

describe('RequirementField', () => {
  it('says when the browser refuses to copy the value, rather than that it was copied', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    vi.spyOn(navigator, 'clipboard', 'get').mockReturnValue({ writeText } as unknown as Clipboard);
    render(
      <dl>
        <RequirementField label="Name" value="Weight" />
      </dl>,
    );

    await user.click(screen.getByRole('button', { name: 'Copy {{item}}' }));

    expect(writeText).toHaveBeenCalledWith('Weight');
    expect(
      await screen.findByRole('button', { name: 'Could not copy. Select the text and copy it.' }),
    ).toBeInTheDocument();
  });
});

describe('MultipleChoice', () => {
  const options = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, text: { en: `Option ${id}` } }));

  it('takes several options, and no answer once none is left', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(
      <MultipleChoice
        content={{ question: { en: 'Which?' }, options, multipleAnswers: true }}
        shuffleSeed="attempt"
        onResponseChange={onResponseChange}
      />,
    );

    await user.click(screen.getByRole('checkbox', { name: 'Option b' }));
    await user.click(screen.getByRole('checkbox', { name: 'Option d' }));
    expect(onResponseChange).toHaveBeenLastCalledWith({ selectedOptions: ['b', 'd'] }, true);

    await user.click(screen.getByRole('checkbox', { name: 'Option b' }));
    await user.click(screen.getByRole('checkbox', { name: 'Option d' }));
    expect(onResponseChange).toHaveBeenLastCalledWith({ selectedOptions: [] }, false);
  });

  it('shuffles the options by the attempt, the same each time it is shown', () => {
    const shownOrder = (shuffleSeed: string) => {
      const { unmount } = render(
        <MultipleChoice
          content={{ question: { en: 'Which?' }, options, shuffleOptions: true }}
          shuffleSeed={shuffleSeed}
          onResponseChange={vi.fn()}
        />,
      );
      const order = screen.getAllByRole('radio').map((radio: HTMLInputElement) => radio.value);
      unmount();
      return order.join('');
    };

    const orders = ['first', 'second', 'third', 'fourth'].map(shownOrder);
    expect(orders.map((order) => [...order].sort().join(''))).toEqual(Array(4).fill('abcde'));
    expect(new Set(orders).size).toBeGreaterThan(1);
    expect(shownOrder('first')).toBe(orders[0]);
  });
});
