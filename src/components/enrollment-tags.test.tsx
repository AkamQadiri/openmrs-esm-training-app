import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { toDateString } from '../utils/helpers';
import EnrollmentTags from './enrollment-tags.component';

const day = 24 * 60 * 60 * 1000;
const dayFromNow = (days: number) => toDateString(new Date(Date.now() + days * day));

describe('EnrollmentTags', () => {
  it('marks an assigned course as overdue when the server says it is, rather than by the day here', () => {
    const { rerender } = render(
      <EnrollmentTags enrollment={{ assigned: true, dateDue: dayFromNow(0), overdue: true }} />,
    );
    expect(screen.getByText(/Overdue, was due/)).toBeInTheDocument();

    rerender(<EnrollmentTags enrollment={{ assigned: true, dateDue: dayFromNow(-1), overdue: false }} />);
    expect(screen.queryByText(/Overdue, was due/)).not.toBeInTheDocument();
  });

  it('gives the due date of an assigned course, or says it is assigned when it has none', () => {
    const { rerender } = render(<EnrollmentTags enrollment={{ assigned: true, dateDue: dayFromNow(3) }} />);
    expect(screen.getByText(/Due/)).toBeInTheDocument();

    rerender(<EnrollmentTags enrollment={{ assigned: true }} />);
    expect(screen.getByText('Assigned')).toBeInTheDocument();
  });

  it('marks a test enrollment', () => {
    render(<EnrollmentTags enrollment={{ test: true }} />);
    expect(screen.getByText('Test enrollment')).toBeInTheDocument();
  });
});
