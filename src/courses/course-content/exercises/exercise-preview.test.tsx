import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { checkResponse } from '../../../resources/exercise.resource';
import { type Exercise } from '../../../types';
import ExercisePreview from './exercise-preview.component';

vi.mock('../../../resources/exercise.resource', () => ({ checkResponse: vi.fn() }));

const exercise: Exercise = {
  uuid: 'exercise-uuid',
  name: 'Open source',
  exerciseType: 'TRUE_FALSE',
  content: { statement: { en: 'OpenMRS is open source.' } },
};

describe('ExercisePreview', () => {
  it('checks an answer against the saved exercise, and then lets the author try another', async () => {
    const user = userEvent.setup();
    vi.mocked(checkResponse).mockResolvedValue({ data: { correct: false, feedback: 'Look at the license.' } } as never);
    render(<ExercisePreview exercise={exercise} isSaved />);

    expect(screen.getByRole('button', { name: 'Check answer' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'False' }));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));

    expect(checkResponse).toHaveBeenCalledWith('exercise-uuid', { answer: false });
    expect(screen.getByRole('status')).toHaveTextContent('Look at the license.');

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('radio', { name: 'False' })).not.toBeChecked();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('checks nothing while the exercise has changes the server does not know', () => {
    render(<ExercisePreview exercise={exercise} isSaved={false} />);

    expect(screen.queryByRole('button', { name: 'Check answer' })).not.toBeInTheDocument();
    expect(screen.getByText('Save the exercise to check answers here.')).toBeInTheDocument();
  });
});
