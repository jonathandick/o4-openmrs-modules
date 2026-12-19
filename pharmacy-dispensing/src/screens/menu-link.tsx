// "Dispensing" in the app menu: opens the module's own page.
import React from 'react';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';

export function AppMenuLink() {
  const { t } = useTranslation();
  return (
    <ConfigurableLink data-pd-menu-link="" to="${openmrsSpaBase}/pharmacy-dispensing">
      {t('menuLink', 'Dispensing')}
    </ConfigurableLink>
  );
}
