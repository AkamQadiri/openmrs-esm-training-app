import React from 'react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { showModal, userHasAccess } from '@openmrs/esm-framework';
import { restoreCertificate, useCompletionByCode } from '../resources/completion.resource';
import VerifyCertificate from './verify-certificate.component';

vi.mock('../resources/completion.resource', () => ({ restoreCertificate: vi.fn(), useCompletionByCode: vi.fn() }));

function showPage(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <VerifyCertificate />
    </MemoryRouter>,
  );
}

describe('VerifyCertificate', () => {
  it('looks up the code the address gives and shows the completion', () => {
    vi.mocked(useCompletionByCode).mockImplementation(
      (code) =>
        ({
          completion: code
            ? {
                uuid: 'completion-uuid',
                verificationCode: code,
                user: { uuid: 'amina-uuid', display: 'adiallo', person: { display: 'Amina Diallo' } },
                course: { uuid: 'c1', display: 'Registering patients' },
                dateCompleted: '2026-12-01T10:00:00.000+0000',
                score: 90,
                passMark: 80,
                passed: true,
                status: 'VALID',
              }
            : undefined,
          isLoading: false,
        }) as ReturnType<typeof useCompletionByCode>,
    );
    showPage('/verify?code=K7QX2M9PWQ');

    expect(useCompletionByCode).toHaveBeenLastCalledWith('K7QX2M9PWQ');
    expect(screen.getByRole('textbox', { name: 'Verification code' })).toHaveValue('K7QX2M9PWQ');
    const result = screen.getByRole('region', { name: 'Certificate found' });
    expect(result).toHaveTextContent('Amina Diallo');
    expect(result).toHaveTextContent('adiallo');
    expect(result).toHaveTextContent('Registering patients');
    expect(result).toHaveTextContent('01-Dec-2026');
    expect(result).toHaveTextContent('90%');
    expect(result).toHaveTextContent('Valid');
    expect(screen.getByText('Certificate found: {{student}}, {{course}}')).toHaveAttribute('role', 'status');
  });

  it('says that a record completed below the pass mark is no certificate', () => {
    vi.mocked(useCompletionByCode).mockReturnValue({
      completion: {
        uuid: 'completion-uuid',
        verificationCode: 'K7QX2M9PWQ',
        user: { uuid: 'amina-uuid', display: 'adiallo', person: { display: 'Amina Diallo' } },
        course: { uuid: 'c1', display: 'Registering patients' },
        dateCompleted: '2026-12-01T10:00:00.000+0000',
        score: 50,
        passMark: 80,
        passed: false,
        status: 'NOT_PASSED',
      },
      isLoading: false,
    } as ReturnType<typeof useCompletionByCode>);
    showPage('/verify?code=K7QX2M9PWQ');

    expect(screen.getByRole('region', { name: 'Completion record found, not passed' })).toHaveTextContent('Not passed');
    expect(screen.queryByRole('region', { name: 'Certificate found' })).not.toBeInTheDocument();
  });

  it('lets a manager revoke a certificate, and restore a revoked one', async () => {
    const user = userEvent.setup();
    const mutate = vi.fn();
    const completion = {
      uuid: 'completion-uuid',
      user: { uuid: 'amina-uuid', display: 'adiallo' },
      course: { uuid: 'c1', display: 'Registering patients' },
      status: 'VALID',
    };
    vi.mocked(userHasAccess).mockReturnValue(true);
    vi.mocked(restoreCertificate).mockResolvedValue(undefined);
    vi.mocked(useCompletionByCode).mockReturnValue({ completion, isLoading: false, mutate } as never);
    const page = () => (
      <MemoryRouter initialEntries={['/verify?code=K7QX2M9PWQ']}>
        <VerifyCertificate />
      </MemoryRouter>
    );
    const { rerender } = render(page());

    await user.click(screen.getByRole('button', { name: 'Revoke certificate' }));
    expect(showModal).toHaveBeenCalledWith(
      'training-revoke-certificate-modal',
      expect.objectContaining({ completion }),
      expect.any(Function),
    );

    vi.mocked(useCompletionByCode).mockReturnValue({
      completion: { ...completion, status: 'REVOKED', revokeReason: 'Wrong person' },
      isLoading: false,
      mutate,
    } as never);
    rerender(page());
    expect(screen.getByRole('region')).toHaveTextContent('Wrong person');
    await user.click(screen.getByRole('button', { name: 'Restore certificate' }));
    expect(restoreCertificate).toHaveBeenCalledWith('completion-uuid');
    expect(mutate).toHaveBeenCalled();
  });

  it('says when no certificate has the code that was entered, without its spaces, dashes and direction marks', async () => {
    const user = userEvent.setup();
    vi.mocked(useCompletionByCode).mockImplementation(
      (code) => ({ completion: code ? null : undefined, isLoading: false }) as ReturnType<typeof useCompletionByCode>,
    );
    showPage('/verify');

    expect(screen.queryByText('No certificate with this code')).not.toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: 'Verification code' }), '\u2068 WRONG-CODE \u2013 1 \u2069');
    await user.click(screen.getByRole('button', { name: 'Verify' }));

    expect(useCompletionByCode).toHaveBeenLastCalledWith('WRONGCODE1');
    // Said by screen readers as well as shown.
    expect(screen.getByText('No certificate with this code', { selector: '[role="status"]' })).toBeInTheDocument();
    expect(screen.getAllByText('No certificate with this code')).toHaveLength(2);
  });

  it('follows the code in the address when the user goes back', async () => {
    const user = userEvent.setup();
    vi.mocked(useCompletionByCode).mockReturnValue({ completion: null, isLoading: false } as ReturnType<
      typeof useCompletionByCode
    >);
    render(
      <MemoryRouter initialEntries={['/verify?code=FIRST']}>
        <VerifyCertificate />
        <BackButton />
      </MemoryRouter>,
    );
    const field = screen.getByRole('textbox', { name: 'Verification code' });

    await user.clear(field);
    await user.type(field, 'SECOND');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    await user.click(screen.getByRole('button', { name: 'Back' }));

    expect(field).toHaveValue('FIRST');
    expect(useCompletionByCode).toHaveBeenLastCalledWith('FIRST');
  });
});

const BackButton = () => {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Back
    </button>
  );
};
