/**
 * The Meta event id of one workshop registration. The browser pixel (services/analytics/metaPixel.ts)
 * and the server (functions/src/meta/workshopRegistrationCapi.ts) both send it, so Meta counts each
 * registration once. The workshop id is part of it because the mobile app stores a registration under
 * the user's id, which is the same for every workshop that user joins.
 *
 * Shared by the website and the functions build: keep it free of imports.
 */
export function workshopRegistrationEventId(workshopId: string, registrationId: string): string {
  return `${workshopId}.${registrationId}`;
}
