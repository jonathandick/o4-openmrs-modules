// "Mortuary" in the app menu: opens the module's own page.
import React from 'react';
import { ConfigurableLink } from '@openmrs/esm-framework';
import { useTranslation } from 'react-i18next';

export function AppMenuLink() {
  const { t } = useTranslation();
  return (
    <ConfigurableLink data-mg-menu-link="" to="${openmrsSpaBase}/mortuary">
      {t('menuLink', 'Mortuary')}
    </ConfigurableLink>
  );
}
