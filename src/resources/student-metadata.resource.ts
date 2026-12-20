import { useCallback } from 'react';
import { useSWRConfig } from 'swr';
import { openmrsFetch, restBaseUrl, useOpenmrsPagination } from '@openmrs/esm-framework';

/** A concept or form a student created in an exercise. The date is epoch milliseconds. */
export interface StudentMetadata {
  type: 'CONCEPT' | 'FORM';
  uuid: string;
  name: string;
  retired: boolean;
  studentName: string;
  exerciseName: string;
  courseName: string;
  dateSubmitted?: number;
}

const studentMetadataUrl = `${restBaseUrl}/training/studentmetadata`;

/**
 * Fetches a page of the concepts and forms students created in exercises, newest first. The query keeps those that have
 * each of its words in their name or in the name of their student, exercise or course.
 */
export function useStudentMetadata(query: string, pageSize: number) {
  const params = new URLSearchParams();
  if (query.trim()) {
    params.append('q', query.trim());
  }
  const { data, ...rest } = useOpenmrsPagination<StudentMetadata>(`${studentMetadataUrl}?${params}`, pageSize, {
    swrConfig: { keepPreviousData: true },
  });
  return { metadata: data ?? [], ...rest };
}

/** Loads every page of the list again, whatever its search, as their keys are full URLs. */
export function useRevalidateStudentMetadata() {
  const { mutate } = useSWRConfig();
  return useCallback(
    () => mutate((key) => typeof key === 'string' && key.includes(`${studentMetadataUrl}?`)),
    [mutate],
  );
}

export function retireStudentMetadata(uuid: string) {
  return openmrsFetch(`${studentMetadataUrl}/${uuid}`, { method: 'DELETE' });
}
