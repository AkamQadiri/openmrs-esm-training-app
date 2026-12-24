import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput } from '@carbon/react';
import { getDecimalSeparator } from '../../utils/helpers';

interface DecimalInputProps {
  id: string;
  labelText: string;
  /** The number, nothing when the field is empty, or NaN when it holds something else. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}

/**
 * Takes a number with the decimal separator of the user's language, or a point. A number field of the browser takes the
 * separator of the browser's own language instead, and drops the other one, which turns 17,8 into 178.
 */
const DecimalInput: React.FC<DecimalInputProps> = ({ id, labelText, value, onChange }) => {
  const { t } = useTranslation();
  const separator = getDecimalSeparator();
  const [text, setText] = useState(value === undefined ? '' : formatDecimal(value, separator));
  const [isTyping, setIsTyping] = useState(false);

  return (
    <TextInput
      id={id}
      labelText={labelText}
      inputMode="decimal"
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onChange(parseDecimal(event.target.value, separator));
      }}
      onFocus={() => setIsTyping(true)}
      onBlur={() => setIsTyping(false)}
      invalid={Number.isNaN(value) && !isTyping}
      invalidText={t('enterNumber', 'Enter a number, such as {{example}}', {
        example: formatDecimal(17.8, separator),
      })}
    />
  );
};

/** Writes a number without grouping and with the digits 0 to 9, as the field takes it. */
function formatDecimal(value: number, separator: string) {
  return String(value).replace('.', separator);
}

function parseDecimal(text: string, separator: string): number | undefined {
  // Where the separator is a comma, 150.000 is a hundred and fifty thousand.
  if (separator === ',' && /^-?[1-9]\d{0,2}(\.\d{3})+$/.test(text.trim())) {
    return NaN;
  }
  // The Arabic separator too, which a browser may not give for Arabic while OpenMRS shows it to students.
  const number = text.trim().replace(separator, '.').replace('٫', '.');
  if (!number) {
    return undefined;
  }
  return /^-?\d+(\.\d+)?$/.test(number) ? Number(number) : NaN;
}

export default DecimalInput;
