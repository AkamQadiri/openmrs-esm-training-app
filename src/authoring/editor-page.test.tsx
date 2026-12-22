import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '@openmrs/esm-framework';
import { useContentLanguage } from '../utils/content-language';
import EditorPage from './editor-page.component';

const EditedLanguage = () => <p>Editing in {useContentLanguage()}</p>;

const allowLocales = (allowedLocales: Array<string>) =>
  vi.mocked(useSession).mockReturnValue({ allowedLocales } as ReturnType<typeof useSession>);

const showEditor = () =>
  render(
    <EditorPage title="Edit lesson" backTo="/courses" backLabel="Back" isSaving={false} onSave={vi.fn()} draft={{}}>
      <EditedLanguage />
    </EditorPage>,
  );

describe('EditorPage', () => {
  it('opens in the language last edited in, or in English once that language is no longer allowed', async () => {
    const user = userEvent.setup();
    allowLocales(['en', 'fr', 'es']);
    const { unmount } = showEditor();
    await user.selectOptions(screen.getByRole('combobox'), 'fr');
    unmount();

    const { unmount: unmountSecond } = showEditor();
    expect(screen.getByText('Editing in fr')).toBeInTheDocument();
    unmountSecond();

    allowLocales(['en', 'es']);
    showEditor();
    expect(screen.getByText('Editing in en')).toBeInTheDocument();
  });
});
