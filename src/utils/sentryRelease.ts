import fingerprint from '../deployment/fingerprint.json';

export const SENTRY_PROJECT_PREFIX = 'ecosmarthomes-seo-hub';

/**
 * Normalizes a Sentry release tag, defaulting to the current deployment fingerprint.
 */
export function formatSentryRelease(raw?: string): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  const value = trimmed || fingerprint.version || '0.0.0';
  return value.startsWith(`${SENTRY_PROJECT_PREFIX}@`)
    ? value
    : `${SENTRY_PROJECT_PREFIX}@${value}`;
}
