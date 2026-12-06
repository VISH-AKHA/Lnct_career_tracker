// MOCK LNCT APP / ERP INTEGRATION ADAPTER
// Strictly for architecture readiness & UI preview.
// Does NOT connect to, scrape, or bypass any live LNCT ERP/AccSoft system.

export function getLnctIntegrationStatus() {
  const configuredEndpoint = import.meta.env?.VITE_LNCT_ERP_API_URL?.trim() || null;
  return {
    connected: false,
    mode: 'Mock Adapter Only',
    configuredEndpoint,
    message:
      'Official LNCT ERP / AccSoft API documentation and authorization are not yet connected. Using mock adapter readiness mode.',
  };
}

/**
 * Parses supported deep-link parameters when launched from an external LNCT portal or notification.
 * Example: /eligibility?company=<drive-id> or /skill-gap?company=<drive-id>&enrollment=0103CS231001
 */
export function parseDeepLinkParams(searchString = '') {
  const params = new URLSearchParams(searchString);
  return {
    companyId: params.get('company') || '',
    enrollmentNo: params.get('enrollment')?.trim().toUpperCase() || '',
    source: params.get('source') || 'direct',
  };
}

/**
 * Mock enrollment mapping preview (never pretends to return verified live ERP data).
 */
export async function mockPreviewEnrollmentMapping(enrollmentNo) {
  const clean = String(enrollmentNo || '').trim().toUpperCase();
  const match = clean.match(/^(\d{4})([A-Z]{2,4})(\d{2})/);

  return {
    isMock: true,
    enrollment_no: clean || null,
    parsedCollegeCode: match ? match[1] : null,
    parsedBranchHint: match ? match[2] : null,
    parsedAdmissionYearHint: match ? 2000 + Number(match[3]) : null,
    erpSyncStatus: 'Not Connected (Mock Preview Only)',
  };
}

