import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import EnrollmentTags from './enrollment-tags.component';

const day = 24 * 60 * 60 * 1000;

describe('EnrollmentTags', () => {
  it('marks an assigned course past its due date as overdue until it is completed', () => {
    const { rerender } = render(<EnrollmentTags enrollment={{ assigned: true, dateDue: Date.now() - day }} />);
    expect(screen.getByText(/Overdue since/)).toBeInTheDocument();

    rerender(<EnrollmentTags enrollment={{ assigned: true, dateDue: Date.now() - day, dateCompleted: Date.now() }} />);
    expect(screen.queryByText(/Overdue since/)).not.toBeInTheDocument();
  });

  it('gives the due date of an assigned course, or says it is assigned when it has none', () => {
    const { rerender } = render(<EnrollmentTags enrollment={{ assigned: true, dateDue: Date.now() + 3 * day }} />);
    expect(screen.getByText(/Due/)).toBeInTheDocument();

    rerender(<EnrollmentTags enrollment={{ assigned: true }} />);
    expect(screen.getByText('Assigned')).toBeInTheDocument();
  });

  it('marks a test enrollment', () => {
    render(<EnrollmentTags enrollment={{ test: true }} />);
    expect(screen.getByText('Test enrollment')).toBeInTheDocument();
  });
});
