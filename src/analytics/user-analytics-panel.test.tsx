import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useStudentSearch, useUserAnalytics } from '../resources/analytics.resource';
import UserAnalyticsPanel from './user-analytics-panel.component';

vi.mock('../resources/analytics.resource', () => ({
  useStudentSearch: vi.fn(),
  useUserAnalytics: vi.fn(),
}));

const amina = { uuid: 'amina-uuid', display: 'amina', person: { display: 'Amina Diallo' } };

describe('UserAnalyticsPanel', () => {
  it('finds a student by name and shows their analytics', async () => {
    const user = userEvent.setup();
    vi.mocked(useUserAnalytics).mockReturnValue({ isLoading: false } as ReturnType<typeof useUserAnalytics>);
    vi.mocked(useStudentSearch).mockImplementation(
      (query) =>
        ({ students: query === 'ami' ? [amina] : [], isLoading: false }) as ReturnType<typeof useStudentSearch>,
    );
    const onSelectStudent = vi.fn();
    render(<UserAnalyticsPanel user={null} onSelectStudent={onSelectStudent} />);

    await user.type(screen.getByRole('searchbox'), 'ami');
    await user.click(await screen.findByRole('button', { name: 'Amina Diallo' }));

    expect(onSelectStudent).toHaveBeenCalledWith(amina);
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });
});
