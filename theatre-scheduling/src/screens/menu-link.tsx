// "Theatre list" in the app menu: opens the module's own page.
import React from 'react';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';

export function AppMenuLink() {
  const { t } = useTranslation();
  return (
    <ConfigurableLink data-ts-menu-link="" to="${openmrsSpaBase}/theatre-list">
      {t('menuLink', 'Theatre list')}
    </ConfigurableLink>
  );
}
