import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ComboBox } from '@carbon/react';
import { restBaseUrl, useDebounce, useOpenmrsSWR } from '@openmrs/esm-framework';
import { type NamedConcept } from '../../types';
import { useContentLanguage } from '../../utils/content-language';
import { getLocalizedText } from '../../utils/helpers';

interface FoundConcept {
  uuid: string;
  display: string;
  datatype: { name: string } | null;
  names: Array<{ name: string; locale: string; localePreferred: boolean }>;
}

interface ConceptPickerProps {
  id: string;
  labelText: string;
  helperText?: string;
  value: NamedConcept | undefined;
  /** Receives the chosen concept, and whether its values are other concepts, or nothing once it is cleared. */
  onChange: (concept: NamedConcept | undefined, isCoded: boolean) => void;
  invalidText?: string;
}

/**
 * Finds a concept of this server by its name. The exercise keeps its uuid, which the grader compares, and its names,
 * which students see.
 */
const ConceptPicker: React.FC<ConceptPickerProps> = ({ id, labelText, helperText, value, onChange, invalidText }) => {
  const { t } = useTranslation();
  const language = useContentLanguage();
  const [input, setInput] = useState('');
  const chosenName = getLocalizedText(language, value?.name);
  const query = useDebounce(input).trim();
  const { data } = useOpenmrsSWR<{ results: Array<FoundConcept> }>(
    query && query !== chosenName
      ? `${restBaseUrl}/concept?${new URLSearchParams({
          q: query,
          v: 'custom:(uuid,display,datatype:(name),names:(name,locale,localePreferred))',
          limit: '20',
        })}`
      : null,
  );
  const { data: known } = useOpenmrsSWR<{ results: Array<unknown> }>(
    value && `${restBaseUrl}/concept?${new URLSearchParams({ references: value.id, v: 'custom:(uuid)' })}`,
  );
  // The same object while it is the same concept, since the field drops what is typed into it for another one.
  const chosen = useMemo(
    () => (value ? { uuid: value.id, display: chosenName, datatype: null, names: [] } : null),
    [value, chosenName],
  );

  return (
    <ComboBox<FoundConcept>
      id={id}
      titleText={labelText}
      helperText={helperText}
      items={data?.data.results ?? []}
      itemToString={(concept) => concept?.display ?? ''}
      selectedItem={chosen}
      onInputChange={setInput}
      onChange={({ selectedItem }) =>
        onChange(
          selectedItem ? { id: selectedItem.uuid, name: getNames(selectedItem) } : undefined,
          ['Coded', 'Boolean'].includes(selectedItem?.datatype?.name),
        )
      }
      placeholder={t('searchConcept', 'Search for a concept')}
      invalid={Boolean(invalidText)}
      invalidText={invalidText}
      warn={known?.data.results.length === 0}
      warnText={t(
        'pickedConceptNotOnServer',
        'This server does not have this concept, so students cannot get the exercise right here.',
      )}
    />
  );
};

/** The name of the concept that the dictionary shows in each language, with English, which students fall back to. */
function getNames({ display, names }: FoundConcept): NamedConcept['name'] {
  const preferred = names.filter((name) => name.localePreferred);
  return { en: display, ...Object.fromEntries(preferred.map(({ locale, name }) => [locale.replace('_', '-'), name])) };
}

export default ConceptPicker;
