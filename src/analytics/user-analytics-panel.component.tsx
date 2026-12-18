import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InlineLoading, Layer, Search } from '@carbon/react';
import { ErrorState, useDebounce } from '@openmrs/esm-framework';
import { UserProgress } from '../components';
import { useUserAnalytics, useUserByUsername } from '../resources/analytics.resource';
import panelStyles from './analytics-panel.scss';
import styles from './user-analytics-panel.scss';

const UserAnalyticsPanel: React.FC = () => {
  const { t } = useTranslation();
  const [username, setUsername] = useState('');
  const debouncedUsername = useDebounce(username, 500);
  const { user, isLoading: isLoadingUser, error: userError } = useUserByUsername(debouncedUsername);
  const { userAnalytics, isLoading: isLoadingAnalytics, error: analyticsError } = useUserAnalytics(user?.uuid);
  const error = userError ?? analyticsError;

  let content: React.ReactNode;
  if (isLoadingUser || isLoadingAnalytics) {
    content = <InlineLoading description={t('loading', 'Loading...')} />;
  } else if (error) {
    content = <ErrorState headerTitle={t('userAnalytics', 'User analytics')} error={error} />;
  } else if (userAnalytics) {
    content = (
      <>
        {userAnalytics.user && (
          <h2 className={styles.userName}>
            {t('analyticsFor', 'Analytics for {{name}}', {
              name: userAnalytics.user.display,
              interpolation: { escapeValue: false },
            })}
          </h2>
        )}
        <UserProgress userAnalytics={userAnalytics} />
      </>
    );
  } else if (debouncedUsername.trim() && !user) {
    content = <p>{t('userNotFound', 'User not found')}</p>;
  } else {
    content = <p>{t('enterUsernameToViewAnalytics', 'Enter username to view analytics')}</p>;
  }

  return (
    <section className={panelStyles.panel}>
      {/* The layer gives the field the white background it needs on the gray page. */}
      <Layer className={panelStyles.filter}>
        <Search
          id="user-search"
          labelText={t('searchUser', 'Search user')}
          placeholder={t('enterUsername', 'Enter username')}
          value={username}
          onChange={(event) => setUsername(event.target.value)}
        />
      </Layer>
      {content}
    </section>
  );
};

export default UserAnalyticsPanel;
