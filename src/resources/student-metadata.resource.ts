import { openmrsFetch, restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';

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

/** Fetches the concepts and forms students created in exercises, newest first. */
export function useStudentMetadata() {
  const { data, ...rest } = useOpenmrsSWR<{ results: Array<StudentMetadata> }>(studentMetadataUrl);
  return { metadata: data?.data.results ?? [], ...rest };
}

export function retireStudentMetadata(uuid: string) {
  return openmrsFetch(`${studentMetadataUrl}/${uuid}`, { method: 'DELETE' });
}
