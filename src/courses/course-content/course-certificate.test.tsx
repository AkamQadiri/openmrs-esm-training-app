import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useConfig, useSession } from '@openmrs/esm-framework';
import { useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseStructure } from '../../types';
import CourseCertificate from './course-certificate.component';

vi.mock('react-router-dom', () => ({ useParams: () => ({ courseUuid: 'course-uuid' }) }));
vi.mock('../../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));
vi.mock('../../resources/enrollment.resource', () => ({ useEnrollment: vi.fn() }));

function mockCourse(
  dateCompleted?: string,
  result: Pick<CourseEnrollment, 'score' | 'passed' | 'verificationCode' | 'test' | 'revoked'> = {},
) {
  vi.mocked(useSession).mockReturnValue({ user: { person: { display: 'Nadia Rahman' } } } as ReturnType<
    typeof useSession
  >);
  vi.mocked(useCourseStructure).mockReturnValue({
    courseStructure: { name: 'Registering patients', modules: [], passMark: 80 } as CourseStructure,
    isLoading: false,
  } as ReturnType<typeof useCourseStructure>);
  vi.mocked(useEnrollment).mockReturnValue({
    enrollment: { uuid: 'enrollment-uuid', dateCompleted, ...result } as CourseEnrollment,
    isLoading: false,
  } as ReturnType<typeof useEnrollment>);
}

describe('CourseCertificate', () => {
  it('certifies that the student completed the course, and prints it', async () => {
    const user = userEvent.setup();
    const print = vi.fn();
    window.print = print;
    mockCourse('2026-12-01T10:00:00.000+0000');
    render(<CourseCertificate />);

    const certificate = screen.getByRole('region', { name: 'Certificate of completion' });
    expect(certificate).toHaveTextContent('Nadia Rahman');
    expect(certificate).toHaveTextContent('Registering patients');
    await user.click(screen.getByRole('button', { name: /Print/ }));
    expect(print).toHaveBeenCalled();
  });

  it('gives the score of a student who passed in the same sentence as the date', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { score: 90, passed: true });
    render(<CourseCertificate />);

    expect(screen.getByRole('region', { name: 'Certificate of completion' })).toHaveTextContent(/with a score of 90/);
  });

  it('gives the verification code of the completion and where to verify it', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { verificationCode: 'K7QX-2M9P' });
    render(<CourseCertificate />);

    const certificate = screen.getByRole('region', { name: 'Certificate of completion' });
    expect(certificate).toHaveTextContent('Verification code: {{code}}');
    expect(certificate).toHaveTextContent('Anyone can check this certificate at {{url}}');
  });

  it('leaves the verification code out of a completion without one, such as a test enrollment', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { verificationCode: null });
    render(<CourseCertificate />);

    expect(screen.getByRole('region', { name: 'Certificate of completion' })).not.toHaveTextContent(
      'Verification code',
    );
  });

  it('marks the certificate of a test enrollment as not one, on the page and in print', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { verificationCode: null, test: true });
    render(<CourseCertificate />);

    expect(screen.getAllByText('Test enrollment, not a certificate')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Certificate of completion' })).toHaveTextContent(
      'Test enrollment, not a certificate',
    );
  });

  it('names the issuer that the configuration gives', () => {
    vi.mocked(useConfig).mockReturnValue({ certificateIssuer: 'Kigali Training Center' });
    mockCourse('2026-12-01T10:00:00.000+0000');
    render(<CourseCertificate />);

    expect(screen.getByText('Issued by {{issuer}}')).toBeInTheDocument();
  });

  it('gives no certificate to a student whose score is below the pass mark', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { score: 50, passed: false });
    render(<CourseCertificate />);

    expect(screen.queryByRole('region', { name: 'Certificate of completion' })).not.toBeInTheDocument();
    expect(screen.getByText('Pass the course to get its certificate')).toBeInTheDocument();
  });

  it('gives no certificate for a course the student has not completed', () => {
    mockCourse();
    render(<CourseCertificate />);

    expect(screen.queryByRole('region', { name: 'Certificate of completion' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Print/ })).not.toBeInTheDocument();
  });

  it('shows no certificate once it was revoked', () => {
    mockCourse('2026-12-01T10:00:00.000+0000', { passed: true, revoked: true });
    render(<CourseCertificate />);

    expect(screen.queryByRole('region', { name: 'Certificate of completion' })).not.toBeInTheDocument();
    expect(screen.getByText('This certificate was revoked')).toBeInTheDocument();
  });
});
