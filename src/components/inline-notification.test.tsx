import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import InlineNotification from './inline-notification.component';

describe('InlineNotification', () => {
  it("names its icon and close button in the user's language instead of Carbon's English", () => {
    render(<InlineNotification kind="warning" title="Check the file" />);

    expect(screen.getByRole('img', { name: 'Warning' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(screen.queryByText('warning icon')).not.toBeInTheDocument();
  });
});
