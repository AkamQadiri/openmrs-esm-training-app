import { Type } from '@openmrs/esm-framework';

export const configSchema = {
  defaultStudentLocationUuid: {
    _type: Type.UUID,
    _default: '',
    _description: 'The uuid of the location set as default location of bulk created students. Optional.',
  },
  certificateIssuer: {
    _type: Type.String,
    _default: '',
    _description:
      'The organization that issues the certificates, such as the hospital or training program, shown on each certificate. Optional.',
  },
};

export type Config = {
  defaultStudentLocationUuid: string;
  certificateIssuer: string;
};
