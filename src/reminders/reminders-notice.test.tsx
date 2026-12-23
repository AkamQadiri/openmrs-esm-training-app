import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useEnrollments } from '../resources/enrollment.resource';
import RemindersNotice from './reminders-notice.component';

vi.mock('../resources/enrollment.resource', () => ({ useEnrollments: vi.fn() }));

const overdue = {
  uuid: 'e1',
  course: { uuid: 'c1', display: 'Registering patients' },
  progressPercentage: 0,
  assigned: true,
  dateDue: '2026-01-01',
  overdue: true,
};

describe('RemindersNotice', () => {
  it('lists the overdue courses every time the dashboard opens', () => {
    vi.mocked(useEnrollments).mockReturnValue({ enrollments: [overdue] } as ReturnType<typeof useEnrollments>);
    render(<RemindersNotice />);

    expect(screen.getByText('Training reminders')).toBeInTheDocument();
    expect(screen.getByText('Overdue: {{courses}}')).toBeInTheDocument();
  });

  it('shows nothing without reminders', () => {
    vi.mocked(useEnrollments).mockReturnValue({ enrollments: [] } as ReturnType<typeof useEnrollments>);
    const { container } = render(<RemindersNotice />);

    expect(container).toBeEmptyDOMElement();
  });
});
