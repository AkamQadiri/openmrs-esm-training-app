import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useOpenmrsFetchAll, useOpenmrsSWR } from '@openmrs/esm-framework';
import { useCompletionByCode, useUserCompletions } from './completion.resource';
import { requestedFields } from './representation.test-utils';

const readFields = [
  'uuid',
  'verificationCode',
  'user',
  'course',
  'dateCompleted',
  'score',
  'passMark',
  'passed',
  'status',
  'dateExpires',
  'revokeReason',
];

describe('completion requests', () => {
  it('ask for every field the verification page reads', () => {
    vi.mocked(useOpenmrsSWR).mockReturnValue({ data: undefined, isLoading: true } as ReturnType<typeof useOpenmrsSWR>);
    renderHook(() => useCompletionByCode('K7QX2M9PWQ'));

    expect(requestedFields(vi.mocked(useOpenmrsSWR).mock.calls[0][0] as string)).toEqual(readFields);
  });

  it('ask for every field the completion history reads', () => {
    vi.mocked(useOpenmrsFetchAll).mockReturnValue({ data: [], isLoading: false } as ReturnType<
      typeof useOpenmrsFetchAll
    >);
    renderHook(() => useUserCompletions('user-uuid'));

    expect(requestedFields(vi.mocked(useOpenmrsFetchAll).mock.calls[0][0] as string)).toEqual(readFields);
  });
});
