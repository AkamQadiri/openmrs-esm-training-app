import { describe, expect, it, vi } from 'vitest';
import { openmrsFetch } from '@openmrs/esm-framework';
import { type EditableExercise, saveExercise } from './authoring.resource';

const saved: EditableExercise = {
  uuid: 'e1',
  version: 3,
  names: { en: 'Statement' },
  exerciseType: 'TRUE_FALSE',
  content: { statement: { en: 'A concept has a name' } },
  validation: { correctAnswer: true },
  answered: true,
};

describe('saveExercise', () => {
  it('sends only the changed fields of a saved exercise, with the version they were changed from', () => {
    saveExercise(
      { ...saved, names: { en: 'Statement', fr: 'Affirmation' }, validation: { correctAnswer: true } },
      saved,
    );

    const [url, options] = vi.mocked(openmrsFetch).mock.lastCall;
    expect(url).toMatch(/training\/exercise\/e1\?/);
    expect(options.body).toEqual({ names: { en: 'Statement', fr: 'Affirmation' }, version: 3 });
  });

  it('sends the question and its correct answer together when either changed', () => {
    const content = { statement: { en: 'A concept has a name.' } };
    saveExercise({ ...saved, content }, saved);
    expect(vi.mocked(openmrsFetch).mock.lastCall[1].body).toEqual({
      content,
      validation: { correctAnswer: true },
      version: 3,
    });

    saveExercise({ ...saved, validation: { correctAnswer: false } }, saved);
    expect(vi.mocked(openmrsFetch).mock.lastCall[1].body).toEqual({
      content: saved.content,
      validation: { correctAnswer: false },
      version: 3,
    });
  });

  it('does not send a text that was entered and removed again', () => {
    const exercise = { ...saved, names: { en: 'Statement', fr: 'Affirmation' }, feedback: null };
    saveExercise(
      { ...exercise, names: { fr: 'Affirmation', en: 'Statement' }, feedback: { correct: undefined } },
      exercise,
    );

    expect(vi.mocked(openmrsFetch).mock.lastCall[1].body).toEqual({ version: 3 });
  });

  it('sends every field of a new exercise', () => {
    const { uuid, version, answered, ...exercise } = saved;
    saveExercise(exercise);

    const [url, options] = vi.mocked(openmrsFetch).mock.lastCall;
    expect(url).toMatch(/training\/exercise\?/);
    expect(options.body).toEqual(exercise);
  });
});
