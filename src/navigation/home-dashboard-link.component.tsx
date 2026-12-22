import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { ConfigurableLink } from '@openmrs/esm-framework';
import styles from './side-nav-link.scss';

/** The dashboard's name in routes.json, which is also its path under the home page. */
const homeDashboardName = 'training';

const HomeDashboardLink: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const isActive = location.pathname.split('/home/')[1]?.split('/')[0] === homeDashboardName;

  return (
    <ConfigurableLink
      to={`${window.spaBase}/home/${homeDashboardName}`}
      className={classNames('cds--side-nav__link', styles.link, { 'active-left-nav-link': isActive })}
    >
      {t('training', 'Training')}
    </ConfigurableLink>
  );
};

/** The link to the training dashboard in the home page's navigation. */
const HomeDashboardLinkExtension: React.FC = () => (
  <BrowserRouter>
    <HomeDashboardLink />
  </BrowserRouter>
);

export default HomeDashboardLinkExtension;
