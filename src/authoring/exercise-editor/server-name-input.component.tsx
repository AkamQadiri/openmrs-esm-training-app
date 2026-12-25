import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from '@carbon/react';
import { restBaseUrl, useOpenmrsFetchAll } from '@openmrs/esm-framework';

interface ServerNameInputProps {
  id: string;
  labelText: string;
  helperText?: string;
  invalidText?: string;
  /** The REST resource whose names are suggested. */
  resource: 'conceptclass' | 'conceptsource' | 'encountertype' | 'visittype';
  value: string;
  onChange: (value: string) => void;
}

/**
 * Takes the name of something the server keeps, which the grader compares as it is written. It suggests the server's
 * names and only warns about another one, since the course may be written for another server.
 */
const ServerNameInput: React.FC<ServerNameInputProps> = ({ id, resource, value, onChange, invalidText, ...props }) => {
  const { t } = useTranslation();
  const { data } = useOpenmrsFetchAll<{ name: string }>(`${restBaseUrl}/${resource}?v=custom:(name)`);
  const [isTyping, setIsTyping] = useState(false);
  const isUnknown = Boolean(value) && !isTyping && data?.some(({ name }) => name === value) === false;

  return (
    <div>
      <TextInput
        {...props}
        id={id}
        list={`${id}-names`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onFocus={() => setIsTyping(true)}
        onBlur={() => setIsTyping(false)}
        invalid={Boolean(invalidText)}
        invalidText={invalidText}
        warn={isUnknown}
        warnText={t(
          'nameNotOnServer',
          'This server has nothing with this name, so students cannot get the exercise right here.',
        )}
      />
      <datalist id={`${id}-names`}>{data?.map(({ name }) => <option key={name} value={name} />)}</datalist>
    </div>
  );
};

export default ServerNameInput;
