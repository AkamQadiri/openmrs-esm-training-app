import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from '@carbon/react';
import { isValidUUID } from '../../../utils/helpers';
import styles from './uuid-input.scss';

interface UuidInputProps {
  id: string;
  labelText: string;
  initialValue?: string;
  /** Receives the uuid, an empty string while the input is empty, or null while it is not a valid uuid. */
  onChange: (uuid: string | null) => void;
  readOnly?: boolean;
}

/** The optional input where the student enters the uuid of what they created, when its name does not find it. */
const UuidInput: React.FC<UuidInputProps> = ({ id, labelText, initialValue = '', onChange, readOnly = false }) => {
  const { t } = useTranslation();
  const [value, setValue] = useState(initialValue);
  const report = (uuid: string) => onChange(uuid === '' || isValidUUID(uuid) ? uuid : null);

  // The empty input is already an answer, and a retry starts from the last one.
  useEffect(() => {
    report(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    // OpenMRS stores uuids in lower case, and the server accepts only that form.
    const uuid = event.target.value.trim().toLowerCase();
    setValue(uuid);
    report(uuid);
  };

  return (
    <footer className={styles.submissionSection}>
      <TextInput
        id={id}
        labelText={labelText}
        value={value}
        onChange={handleChange}
        helperText={t('uuidFormat', 'Format: xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx')}
        readOnly={readOnly}
        invalid={value !== '' && !isValidUUID(value)}
        invalidText={t('invalidUuidFormat', 'Invalid UUID format')}
      />
    </footer>
  );
};

export default UuidInput;
