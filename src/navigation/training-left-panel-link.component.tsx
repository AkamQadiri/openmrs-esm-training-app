import React from 'react';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { ConfigurableLink } from '@openmrs/esm-framework';
import styles from './side-nav-link.scss';

interface LinkConfig {
  /** The translation key of the link text. */
  name: string;
  /** The English link text. */
  title: string;
  /** The path under the training page. */
  path: string;
}

const LinkExtension: React.FC<{ config: LinkConfig }> = ({ config }) => {
  const { name, title, path } = config;
  const { t } = useTranslation();
  const location = useLocation();

  // Every page under a course, such as a lesson or the feedback form, belongs under Courses.
  const section = location.pathname.split('/training/')[1]?.split('/')[0];

  return (
    <ConfigurableLink
      to={`${window.spaBase}/training/${path}`}
      className={classNames('cds--side-nav__link', styles.link, { 'active-left-nav-link': path === section })}
    >
      {t(name, title)}
    </ConfigurableLink>
  );
};

export const createLeftPanelLink = (config: LinkConfig) => () => (
  <BrowserRouter>
    <LinkExtension config={config} />
  </BrowserRouter>
);
