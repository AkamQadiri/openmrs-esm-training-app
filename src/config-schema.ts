import { Type } from '@openmrs/esm-framework';

export const configSchema = {
  defaultStudentPassword: {
    _type: Type.String,
    _default: '',
    _description:
      'The password for bulk created students whose CSV row has none. When empty, every row needs a password.',
  },
  defaultStudentLocationUuid: {
    _type: Type.UUID,
    _default: '',
    _description: 'The uuid of the location set as default location of bulk created students. Optional.',
  },
};

export type Config = {
  defaultStudentPassword: string;
  defaultStudentLocationUuid: string;
};
