# Printer Business Pro — Setup, Supabase & Production Android Build Guide

## 1. Architecture Summary
- **Mobile Frontend**: React Native CLI (`0.88.1`) + TypeScript (`mobile/`)
- **State & Validation**: Zustand, React Hook Form, Zod
- **Offline Storage & Sync**: Persistent local offline store + idempotent Sync Queue (`pending` / `synced` / `failed` / `conflict`)
- **Cloud Backend**: Supabase PostgreSQL (23 normalized tables), Row Level Security (RLS), Atomic Transactional RPCs, 5 Storage Buckets, and Edge Function (`supabase/`)

---

## 2. Supabase Backend Setup
1. Create a Supabase project at https://supabase.com.
2. Apply SQL migrations in order (via Supabase CLI `supabase db push` or SQL Editor):
   - `supabase/migrations/0001_initial_schema.sql` (23 normalized tables + indexes)
   - `supabase/migrations/0002_functions_and_triggers.sql` (RLS helpers, invoice immutability trigger, `bootstrap_business`, `finalize_sale_atomic`, `finalize_purchase_atomic`)
   - `supabase/migrations/0003_rls_policies.sql` (Strict multi-tenant RLS across all 23 tables)
   - `supabase/migrations/0004_storage_buckets.sql` (`business-logos`, `product-images`, `repair-photos`, `invoice-pdfs`, `attachments`)
   - `supabase/migrations/0005_repair_and_payment_rpcs.sql` (`create_repair_job_atomic`, `add_repair_part_atomic`, `cancel_sale_atomic`)
3. Deploy the Edge Function:
   ```bash
   supabase functions deploy sync-batch
   ```
4. Configure credentials in the app under **More → Settings & Printer → Supabase Cloud & Offline Sync** (enter **Project URL** and **Anon Key** only — never expose `service_role` in the mobile app). See `mobile/.env.example`.

---

## 3. Running Locally on Android (React Native CLI)
```powershell
cd "mobile"
npm install
npm run android
```

---

## 4. QA Verification Commands
```powershell
cd "mobile"
npx tsc --noEmit
npm run lint
npm test -- --watchAll=false
```

---

## 5. Production Release Signing Keystore
Generate a release keystore once (store safely outside Git):
```powershell
keytool -genkeypair -v -storetype PKCS12 -keystore printer-business-pro-release.keystore -alias pbp-release-key -keyalg RSA -keysize 2048 -validity 10000
```
Place `printer-business-pro-release.keystore` in `mobile/android/app/` and add credentials to `mobile/android/gradle.properties`:
```properties
PBP_UPLOAD_STORE_FILE=printer-business-pro-release.keystore
PBP_UPLOAD_KEY_ALIAS=pbp-release-key
PBP_UPLOAD_STORE_PASSWORD=YOUR_STORE_PASSWORD
PBP_UPLOAD_KEY_PASSWORD=YOUR_KEY_PASSWORD
```
Update `signingConfigs.release` in `mobile/android/app/build.gradle` to reference those properties.

---

## 6. Build Production Android APK
```powershell
cd "mobile\android"
.\gradlew.bat assembleRelease
```
Output APK:
`mobile/android/app/build/outputs/apk/release/app-release.apk`

---

## 7. Build Production Android AAB (Google Play Store)
```powershell
cd "mobile\android"
.\gradlew.bat bundleRelease
```
Output AAB:
`mobile/android/app/build/outputs/bundle/release/app-release.aab`
