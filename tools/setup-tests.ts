import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

// The framework mock has no formatDuration or getLocale.
vi.mock('@openmrs/esm-framework', async (importOriginal) => ({
  ...(await importOriginal()),
  formatDuration: vi.fn(),
  getLocale: vi.fn(() => 'en'),
}));

window.openmrsBase = '/openmrs';
window.spaBase = '/spa';
window.getOpenmrsSpaBase = () => '/openmrs/spa/';
