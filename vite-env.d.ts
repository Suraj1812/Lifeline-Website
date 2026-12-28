/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_STRIPE_PUBLISHABLE_KEY: string;
  readonly VITE_API_URL: string;
  readonly VITE_USE_EMULATORS: string;
  /** Meta Pixel id (.env.production only). Empty or missing: no pixel. */
  readonly VITE_META_PIXEL_ID?: string;
  /** Cloudflare Turnstile site key (public). Missing: the human check on lead forms is off (local dev). */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}

/** Test builds only (shell variable META_PIXEL_ANY_HOST=true): the Meta Pixel may run on any host. */
declare const __META_PIXEL_ANY_HOST__: boolean;

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
