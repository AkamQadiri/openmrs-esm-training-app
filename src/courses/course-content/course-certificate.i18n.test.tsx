import React from 'react';
import { render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import { useCourseStructure } from '../../resources/course.resource';
import { useEnrollment } from '../../resources/enrollment.resource';
import { type CourseEnrollment, type CourseStructure } from '../../types';
import CourseCertificate from './course-certificate.component';

// The real react-i18next, past the test alias that mocks it, because the sentence depends on how Trans escapes values.
vi.mock('react-i18next', () => import('../../../node_modules/react-i18next/dist/es/index.js'));
vi.mock('react-router-dom', () => ({ useParams: () => ({ courseUuid: 'course-uuid' }) }));
vi.mock('../../resources/course.resource', () => ({ useCourseStructure: vi.fn() }));
vi.mock('../../resources/enrollment.resource', () => ({ useEnrollment: vi.fn() }));

describe('CourseCertificate with i18next', () => {
  beforeAll(async () => {
    const { initReactI18next } = await import('react-i18next');
    // The framework's date formatting reads the app shell's instance.
    window.i18next = i18next.createInstance();
    await window.i18next.use(initReactI18next).init({ lng: 'en', resources: { en: { translation: {} } } });
  });

  it('prints names with characters that HTML escapes as they are', () => {
    vi.mocked(useSession).mockReturnValue({ user: { person: { display: "Amina O'Neil & Co" } } } as ReturnType<
      typeof useSession
    >);
    vi.mocked(useCourseStructure).mockReturnValue({
      courseStructure: { name: 'Ages <1> to <5> & {{date}}', modules: [] } as CourseStructure,
      isLoading: false,
    } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({
      enrollment: { uuid: 'enrollment-uuid', dateCompleted: '2026-12-01T10:00:00.000+0000' } as CourseEnrollment,
      isLoading: false,
    } as ReturnType<typeof useEnrollment>);
    render(<CourseCertificate />);

    const certificate = screen.getByRole('region', { name: 'Certificate of completion' });
    expect(certificate).toHaveTextContent("Amina O'Neil & Co");
    expect(certificate).toHaveTextContent(
      'completed the training course Ages <1> to <5> & {{date}} on December 1, 2026.',
    );
  });

  it('gives the address where a training manager verifies the certificate', () => {
    vi.mocked(useCourseStructure).mockReturnValue({
      courseStructure: { name: 'Registering patients', modules: [] } as CourseStructure,
      isLoading: false,
    } as ReturnType<typeof useCourseStructure>);
    vi.mocked(useEnrollment).mockReturnValue({
      enrollment: {
        uuid: 'enrollment-uuid',
        dateCompleted: '2026-12-01T10:00:00.000+0000',
        verificationCode: 'K7QX-2M9P',
      } as CourseEnrollment,
      isLoading: false,
    } as ReturnType<typeof useEnrollment>);
    render(<CourseCertificate />);

    expect(screen.getByRole('region', { name: 'Certificate of completion' })).toHaveTextContent(
      `Training managers and analysts can verify this certificate at \u2068${window.location.origin}/spa/training/verify?code=K7QX-2M9P`,
    );
  });
});
