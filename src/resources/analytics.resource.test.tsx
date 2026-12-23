import React from 'react';
import useSWR, { SWRConfig } from 'swr';
import { act, render, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { restBaseUrl } from '@openmrs/esm-framework';
import { useRevalidateCourseAnalytics } from './analytics.resource';

describe('useRevalidateCourseAnalytics', () => {
  it("reloads the course's analytics, its paged students and the assigned training in the app's own cache, and nothing else", async () => {
    const fetcher = vi.fn(async (key: string) => key);
    const keys = [
      `${restBaseUrl}/training/analytics/course/c1`,
      `http://localhost/openmrs${restBaseUrl}/training/enrollment?course=c1&limit=10&startIndex=0&totalCount=true`,
      `${restBaseUrl}/training/analytics/course/c2`,
      `${restBaseUrl}/training/analytics/assigned?role=r1`,
      `http://localhost/openmrs${restBaseUrl}/training/enrollment?role=r1&assigned=true&limit=10&startIndex=0`,
      `http://localhost/openmrs${restBaseUrl}/training/enrollment?course=c2&limit=10&startIndex=0`,
    ];
    const Reader = ({ swrKey }: { swrKey: string }) => {
      useSWR(swrKey, fetcher);
      return null;
    };
    const cache = new Map();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <SWRConfig value={{ provider: () => cache, dedupingInterval: 0 }}>{children}</SWRConfig>
    );
    render(
      <>
        {keys.map((key) => (
          <Reader key={key} swrKey={key} />
        ))}
      </>,
      { wrapper },
    );
    await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(keys.length));
    const { result } = renderHook(() => useRevalidateCourseAnalytics(), { wrapper });

    await act(() => result.current('c1'));

    expect(fetcher.mock.calls.map(([key]) => key)).toEqual([...keys, keys[0], keys[1], keys[3], keys[4]]);
  });
});
