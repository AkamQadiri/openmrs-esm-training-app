import React from 'react';
import { InlineLoading as CarbonInlineLoading, type InlineLoadingProps } from '@carbon/react';
import { getCoreTranslation } from '@openmrs/esm-framework';

/** Carbon's inline loading, with its icon named in the user's language rather than in Carbon's English. */
const InlineLoading: React.FC<InlineLoadingProps> = (props) => (
  <CarbonInlineLoading iconDescription={getCoreTranslation('loading')} {...props} />
);

export default InlineLoading;
