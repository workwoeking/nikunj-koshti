import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

const STORAGE_CONFIG_KEY = '@pbp_supabase_config';

// Default values can be provided at runtime via Settings or build env.
// NEVER store or expose a service_role key in the mobile client.
let runtimeConfig: SupabaseRuntimeConfig = {
  url: '',
  anonKey: '',
};

let clientInstance: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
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
      runtimeConfig = {
        url: parsed.url?.trim() ?? '',
        anonKey: parsed.anonKey?.trim() ?? '',
      };
      clientInstance = null;
    }
  } catch {
    // Ignore storage read errors
  }
  return getSupabaseConfig();
}

export async function saveSupabaseConfig(
  config: SupabaseRuntimeConfig,
): Promise<void> {
  runtimeConfig = {
    url: config.url.trim(),
    anonKey: config.anonKey.trim(),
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
