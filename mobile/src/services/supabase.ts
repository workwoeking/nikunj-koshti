import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

const STORAGE_CONFIG_KEY = '@pbp_supabase_config';

// Default connected project configuration (Public URL + Publishable Key only).
// NEVER store or expose a secret / service_role key in the mobile client.
const DEFAULT_SUPABASE_CONFIG: SupabaseRuntimeConfig = {
  url: 'https://zoaxgvbbaxjadriboqfe.supabase.co',
  anonKey: 'sb_publishable_Zma0LiZZl1OrZV0XGHEnVQ_5La5-daF',
};

let runtimeConfig: SupabaseRuntimeConfig = { ...DEFAULT_SUPABASE_CONFIG };

let clientInstance: SupabaseClient | null = null;

const isJestTestEnv = Boolean(
  (globalThis as { process?: { env?: { JEST_WORKER_ID?: string } } }).process
    ?.env?.JEST_WORKER_ID,
);

export function isSupabaseConfigured(): boolean {
  if (isJestTestEnv) {
    return false;
  }
  return (
    runtimeConfig.url.startsWith('https://') &&
    !runtimeConfig.url.includes('YOUR_PROJECT_REF') &&
    runtimeConfig.anonKey.length > 20 &&
    !runtimeConfig.anonKey.includes('YOUR_SUPABASE_ANON_KEY')
  );
}

export function getSupabaseConfig(): SupabaseRuntimeConfig {
  return { ...runtimeConfig };
}

export async function loadSupabaseConfig(): Promise<SupabaseRuntimeConfig> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
      const url = parsed.url?.trim() || DEFAULT_SUPABASE_CONFIG.url;
      const anonKey = parsed.anonKey?.trim() || DEFAULT_SUPABASE_CONFIG.anonKey;
      runtimeConfig = { url, anonKey };
      clientInstance = null;
    }
  } catch {
    // Keep default config on storage read error
  }
  return getSupabaseConfig();
}

export async function saveSupabaseConfig(
  config: SupabaseRuntimeConfig,
): Promise<void> {
  runtimeConfig = {
    url: config.url.trim() || DEFAULT_SUPABASE_CONFIG.url,
    anonKey: config.anonKey.trim() || DEFAULT_SUPABASE_CONFIG.anonKey,
  };
  clientInstance = null;
  await AsyncStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(runtimeConfig));
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }
  if (!clientInstance) {
    clientInstance = createClient(runtimeConfig.url, runtimeConfig.anonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  }
  return clientInstance;
}
