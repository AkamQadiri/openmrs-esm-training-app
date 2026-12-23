import React, { useState } from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { CopyButton } from '@carbon/react';
import styles from './requirement-field.scss';

interface RequirementFieldProps {
  label: string;
  value: string | number;
  /** Whether to offer a button that copies the value, for values the student types into OpenMRS, where it can. */
  copyable?: boolean;
  className?: string;
}

/** A label and value in a list of the things the student must create. */
const RequirementField: React.FC<RequirementFieldProps> = ({ label, value, copyable = true, className }) => {
  const { t } = useTranslation();
  // The button shows its feedback as it is clicked, and the copy fails a moment later if the browser refuses it.
  const [copyFailed, setCopyFailed] = useState(false);

  return (
    <div className={classNames(styles.requirementField, className)}>
      <dt>{label}</dt>
      <dd>
        {/* Isolated, so that the period of an English description on a right-to-left page stays at its end. */}
        <span dir="auto">{value}</span>
        {/* Browsers offer the clipboard only on HTTPS and localhost, so a server on plain HTTP gets no button. */}
        {copyable && navigator.clipboard && (
          <CopyButton
            iconDescription={t('copyItem', 'Copy {{item}}', { item: label, interpolation: { escapeValue: false } })}
            feedback={
              copyFailed
                ? t('notCopied', 'Could not copy. Select the text and copy it.')
                : t('copied', 'Copied to clipboard')
            }
            onClick={() => {
              setCopyFailed(false);
              navigator.clipboard.writeText(String(value)).catch(() => setCopyFailed(true));
            }}
          />
        )}
      </dd>
    </div>
  );
};

export default RequirementField;
