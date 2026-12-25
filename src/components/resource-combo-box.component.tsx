import React from 'react';
import { useTranslation } from 'react-i18next';
import { ComboBox } from '@carbon/react';
import { type NamedResource } from '../types';
import { getErrorMessage, toSearchText, translateListBox } from '../utils/helpers';

interface ResourceComboBoxProps {
  id: string;
  titleText: string;
  helperText?: string;
  placeholder?: string;
  items: Array<NamedResource>;
  /** Why the items could not be loaded, if so. */
  error?: unknown;
  value: NamedResource | null;
  onChange: (item: NamedResource | null) => void;
}

/** Picks a role, location or the like, from a list that typing narrows down. */
const ResourceComboBox: React.FC<ResourceComboBoxProps> = ({ error, value, onChange, ...props }) => {
  const { t } = useTranslation();

  return (
    <ComboBox<NamedResource>
      {...props}
      translateWithId={translateListBox(t)}
      invalid={Boolean(error)}
      invalidText={error && getErrorMessage(t, error)}
      selectedItem={value}
      itemToString={(item) => item?.display ?? ''}
      // The field holds the chosen item's name until the user types.
      shouldFilterItem={({ item, inputValue }) =>
        inputValue === value?.display || toSearchText(item.display).includes(toSearchText(inputValue ?? ''))
      }
      onChange={({ selectedItem }) => onChange(selectedItem ?? null)}
    />
  );
};

export default ResourceComboBox;
