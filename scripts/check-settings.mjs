// Stops the build when a setting is missing or is a live one, so a half-set-up site never goes online.
import { existsSync } from 'node:fs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

const NEEDED = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
  'VITE_STRIPE_PUBLISHABLE_KEY',
  'VITE_ENCRYPTION_KEY',
];

const missing = NEEDED.filter((name) => !process.env[name]?.trim());
if (missing.length) {
  console.error(`\nThese settings are missing: ${missing.join(', ')}\nIn Vercel: Settings > Environment Variables. Then deploy again.\n`);
  process.exit(1);
}
if (!process.env.VITE_STRIPE_PUBLISHABLE_KEY.startsWith('pk_test_')) {
  console.error('\nVITE_STRIPE_PUBLISHABLE_KEY must be the test key (pk_test_...). This site must never take real payments.\n');
  process.exit(1);
}
console.log('Settings are complete. Building in test mode.');
