import { Type } from '@openmrs/esm-framework';

export const configSchema = {
  defaultStudentLocationUuid: {
    _type: Type.UUID,
    _default: '',
    _description: 'The uuid of the location set as default location of bulk created students. Optional.',
  },
};

export type Config = {
  defaultStudentLocationUuid: string;
};
