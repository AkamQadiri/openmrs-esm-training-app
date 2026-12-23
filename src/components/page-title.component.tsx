import React from 'react';

/**
 * The title of the framework's PageHeader, marked as the page's main heading. PageHeader puts its title in a paragraph,
 * where an h1 element is not allowed.
 */
const PageTitle: React.FC<{ children: string }> = ({ children }) => (
  <span role="heading" aria-level={1}>
    {children}
  </span>
);

export default PageTitle;
