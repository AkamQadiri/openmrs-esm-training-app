import React from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  type FillInBlankContent,
  type MatchingContent,
  type OrderingContent,
  type TrueFalseContent,
} from '../../../types';
import FillInBlank from './fill-in-blank.component';
import Matching from './matching.component';
import Ordering from './ordering.component';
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

describe('Ordering', () => {
  const shownItems = () =>
    screen.getAllByText(/Register the patient|Start a visit|Record vitals/).map((item) => item.textContent);

  it('shows the items in another order than the one they were written in', () => {
    const onResponseChange = vi.fn();
    render(<Ordering content={orderingContent} onResponseChange={onResponseChange} />);

    expect(shownItems()).not.toEqual(['Register the patient', 'Start a visit', 'Record vitals']);
    expect(onResponseChange).toHaveBeenLastCalledWith({
      order: shownItems().map((text) => orderingContent.items.find((item) => item.text.en === text).id),
    });
  });

  it('reports the order the learner arranges', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<Ordering content={orderingContent} onResponseChange={onResponseChange} />);
    const [first, second, third] = onResponseChange.mock.lastCall[0].order;

    await user.click(screen.getAllByRole('button', { name: 'Move down' })[0]);

    expect(onResponseChange).toHaveBeenLastCalledWith({ order: [second, first, third] });
  });

  it('shows the order the learner submitted', () => {
    render(
      <Ordering
        content={orderingContent}
        onResponseChange={vi.fn()}
        submittedResponse={{ order: ['1', '2', '3'] }}
        readOnly
      />,
    );

    expect(shownItems()).toEqual(['Register the patient', 'Start a visit', 'Record vitals']);
  });

  it('keeps the first item from moving up and the last from moving down', () => {
    render(<Ordering content={orderingContent} onResponseChange={vi.fn()} />);

    expect(screen.getAllByRole('button', { name: 'Move up' })[0]).toBeDisabled();
    expect(screen.getAllByRole('button', { name: 'Move down' })[2]).toBeDisabled();
  });
});

describe('Matching', () => {
  it('shows the right-hand items in another order than the one they were written in', () => {
    render(<Matching content={matchingContent} onResponseChange={vi.fn()} />);

    const rightColumn = screen.getAllByRole('list')[1];
    expect(
      within(rightColumn)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).not.toEqual(['Amina', '12 March 1990', '+234 803 555 0199']);
  });

  it('shows the matches the learner submitted', () => {
    render(
      <Matching
        content={matchingContent}
        onResponseChange={vi.fn()}
        submittedResponse={{ name: 'amina', birth: 'date', phone: 'number' }}
        readOnly
      />,
    );

    const leftColumn = screen.getAllByRole('list')[0];
    expect(within(leftColumn).getAllByRole('button', { name: /Matched with/ })).toHaveLength(3);
  });
});

describe('TrueFalse', () => {
  it('reports the chosen answer as a boolean', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<TrueFalse content={trueFalseContent} onResponseChange={onResponseChange} />);

    expect(screen.getByRole('heading', { name: 'OpenMRS is open source.' })).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'False' }));

    expect(onResponseChange).toHaveBeenLastCalledWith({ answer: false });
  });

  it('shows the answer the learner submitted', () => {
    render(
      <TrueFalse
        content={trueFalseContent}
        onResponseChange={vi.fn()}
        submittedResponse={{ answer: false }}
        readOnly
      />,
    );

    expect(screen.getByRole('radio', { name: 'False' })).toBeChecked();
  });
});

describe('FillInBlank', () => {
  it('lets the learner reach each blank with the keyboard and choose an option for it', async () => {
    const user = userEvent.setup();
    const onResponseChange = vi.fn();
    render(<FillInBlank content={fillInBlankContent} onResponseChange={onResponseChange} />);
    const [firstBlank, secondBlank] = screen.getAllByRole('combobox');
    expect(screen.getByText('is written in')).toBeInTheDocument();
    expect(screen.queryByText('1')).not.toBeInTheDocument();

    await user.tab();
    expect(firstBlank).toHaveFocus();
    await user.selectOptions(firstBlank, 'OpenMRS');
    expect(onResponseChange).toHaveBeenLastCalledWith(null);

    await user.tab();
    expect(secondBlank).toHaveFocus();
    await user.selectOptions(secondBlank, 'Java');
    expect(onResponseChange).toHaveBeenLastCalledWith({ 1: 'OpenMRS', 2: 'Java' });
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

  it('shows an option the learner submitted in another language', () => {
    render(
      <FillInBlank
        content={{ text: { en: 'Ask the {1}.' }, options: [{ en: 'Doctor', fr: 'Médecin' }, { en: 'Nurse' }] }}
        onResponseChange={vi.fn()}
        submittedResponse={{ 1: 'Médecin' }}
        readOnly
      />,
    );

    expect((screen.getByRole('combobox') as HTMLSelectElement).selectedOptions[0]).toHaveTextContent('Doctor');
  });

  it('shows the options the learner submitted', () => {
    render(
      <FillInBlank
        content={fillInBlankContent}
        onResponseChange={vi.fn()}
        submittedResponse={{ 1: 'OpenMRS', 2: 'Java' }}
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
        submittedResponse={{ 1: 'OpenMRS', 2: 'Java' }}
        readOnly
      />,
    );

    await user.selectOptions(screen.getAllByRole('combobox')[1], 'Python');

    expect(onResponseChange).not.toHaveBeenCalled();
    expect((screen.getAllByRole('combobox')[1] as HTMLSelectElement).selectedOptions[0]).toHaveTextContent('Java');
  });
});
