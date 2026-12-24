import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from '@carbon/react';
import { restBaseUrl, useOpenmrsSWR } from '@openmrs/esm-framework';

interface ConceptReferenceInputProps {
  id: string;
  /** The uuid of a concept, or a mapping such as CIEL:5089. */
  value: string;
  /** Whether the exercise names the concept, which the grader does not check on its own. */
  hasName: boolean;
  onChange: (value: string) => void;
}

/**
 * Takes the concept a question must use, and shows its name on this server, so that the author sees when another concept
 * was meant. It only warns about one that the server does not have, since the course may be
 * written for another server.
 */
const ConceptReferenceInput: React.FC<ConceptReferenceInputProps> = ({ id, value, hasName, onChange }) => {
  const { t } = useTranslation();
  const [isTyping, setIsTyping] = useState(false);
  // The grader takes spaces around the colon of a mapping, which the server's search does not.
  const reference = isTyping ? '' : value.trim().replace(/\s*:\s*/, ':');
  const { data } = useOpenmrsSWR<{ results: Array<{ display: string }> }>(
    reference && `${restBaseUrl}/concept?${new URLSearchParams({ references: reference, v: 'custom:(display)' })}`,
  );
  const concepts = reference ? data?.data.results : undefined;
  const isUnknown = concepts?.length === 0;
  const isAnyConcept = !isTyping && !reference && hasName;

  return (
    <TextInput
      id={id}
      labelText={t('conceptId', 'Concept uuid or mapping')}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onFocus={() => setIsTyping(true)}
      onBlur={() => setIsTyping(false)}
      helperText={concepts?.[0]?.display}
      warn={isUnknown || isAnyConcept}
      warnText={
        isUnknown
          ? t(
              'conceptNotOnServer',
              'This server has no concept with this uuid or mapping, so students cannot get the exercise right here.',
            )
          : t('conceptNameNotChecked', 'Enter the uuid or a mapping as well. The name alone is not checked.')
      }
    />
  );
};

export default ConceptReferenceInput;
