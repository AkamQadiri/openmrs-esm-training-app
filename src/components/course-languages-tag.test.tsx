import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import CourseLanguagesTag from './course-languages-tag.component';

describe('CourseLanguagesTag', () => {
  it('names the languages a course is translated into', () => {
    render(<CourseLanguagesTag languages={['en', 'fr']} />);
    expect(screen.getByText('English, French')).toBeInTheDocument();
  });

  it('shows nothing for a course in the user language only', () => {
    const { container } = render(<CourseLanguagesTag languages={['en']} />);
    expect(container).toBeEmptyDOMElement();
  });
});
