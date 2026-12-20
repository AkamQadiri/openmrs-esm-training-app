import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { navigate, showSnackbar } from '@openmrs/esm-framework';
import { importCourse } from '../../resources/course.resource';
import ImportCourseButton from './import-course-button.component';

vi.mock('../../resources/course.resource', () => ({ importCourse: vi.fn() }));

const archive = new File(['PK'], 'registering-patients.zip', { type: 'application/zip' });

function chooseArchive() {
  render(<ImportCourseButton />);
  return userEvent.setup().upload(screen.getByLabelText('Import course'), archive);
}

describe('ImportCourseButton', () => {
  it('opens the course an archive creates', async () => {
    vi.mocked(importCourse).mockResolvedValue({ data: { uuid: 'c1', name: 'Registering patients' } } as Awaited<
      ReturnType<typeof importCourse>
    >);

    await chooseArchive();

    expect(importCourse).toHaveBeenCalledWith(archive);
    expect(navigate).toHaveBeenCalledWith({ to: expect.stringContaining('/training/courses/c1') });
  });

  it('says why an archive could not be imported', async () => {
    vi.mocked(importCourse).mockRejectedValue({
      responseBody: { error: { message: 'The archive has no file for the media m1' } },
    });

    await chooseArchive();

    expect(navigate).not.toHaveBeenCalled();
    expect(showSnackbar).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'error', subtitle: 'The archive has no file for the media m1' }),
    );
  });
});
