import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from '@carbon/react';
import { isValidUUID } from '../../../utils/helpers';
import styles from './uuid-input.scss';

interface UuidInputProps {
  id: string;
  labelText: string;
  placeholder: string;
  initialValue?: string;
  /** Receives the uuid, or null while the input is not a valid uuid. */
  onChange: (uuid: string | null) => void;
  readOnly?: boolean;
}

/** The input where the student enters the uuid of what they created. */
const UuidInput: React.FC<UuidInputProps> = ({
  id,
  labelText,
  placeholder,
  initialValue = '',
  onChange,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const [value, setValue] = useState(initialValue);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    // OpenMRS stores uuids in lower case, and the server accepts only that form.
    const uuid = event.target.value.trim().toLowerCase();
    setValue(uuid);
    onChange(isValidUUID(uuid) ? uuid : null);
  };

  return (
    <footer className={styles.submissionSection}>
      <TextInput
        id={id}
        labelText={labelText}
        placeholder={placeholder}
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
