import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import type { BusinessProfile, UserProfile } from '../types/models';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  loadSupabaseConfig,
} from '../services/supabase';
import { generateUuid } from '../utils/formatters';

const AUTH_STORAGE_KEY = '@pbp_auth_session_v1';
const LOCAL_ACCOUNTS_KEY = '@pbp_local_accounts_v1';

interface StoredLocalAccount {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  password: string;
  business?: BusinessProfile;
}

export interface AuthState {
  hydrated: boolean;
  isAuthenticated: boolean;
  rememberMe: boolean;
  user: UserProfile | null;
  business: BusinessProfile | null;
  authMode: 'supabase' | 'offline';
  loading: boolean;
  error: string | null;

  hydrate: () => Promise<void>;
  login: (params: {
    email: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<{ ok: boolean; error?: string }>;
  register: (params: {
    fullName: string;
    email: string;
    mobile: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (
    email: string,
  ) => Promise<{ ok: boolean; message: string }>;
  resetPassword: (
    email: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  registerBusiness: (params: {
    name: string;
    ownerName: string;
    mobile: string;
    email: string;
    address: string;
    state?: string;
    pinCode?: string;
    gstin: string;
    logoUrl?: string;
  }) => Promise<{ ok: boolean; business?: BusinessProfile; error?: string }>;
  updateBusinessProfile: (
    patch: Partial<BusinessProfile>,
  ) => Promise<void>;
  updateUserProfile: (patch: Partial<UserProfile>) => Promise<void>;
  continuePersonalMode: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

function buildDefaultPersonalBusiness(user: UserProfile): BusinessProfile {
  return {
    id: user.defaultBusinessId || generateUuid(),
    ownerId: user.id,
    name: 'N.K TECHNOLOGIES',
    ownerName: user.fullName || 'Nikunj Koshti',
    mobile: user.mobile || '63519 62294 / 84011 89346',
    email: user.email || '',
    address:
      '116 Shayona Arcade opp. Dinesh chamber, Nr. Shyam Shikhar, Bapunagar, Ahmedabad',
    state: 'Gujarat',
    pinCode: '380024',
    gstin: '',
    createdAt: new Date().toISOString(),
  };
}

async function readLocalAccounts(): Promise<StoredLocalAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as StoredLocalAccount[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalAccounts(
  accounts: StoredLocalAccount[],
): Promise<void> {
  await AsyncStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

async function persistSession(payload: {
  user: UserProfile | null;
  business: BusinessProfile | null;
  rememberMe: boolean;
  authMode: 'supabase' | 'offline';
}): Promise<void> {
  if (!payload.user || !payload.rememberMe) {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
}

export const useAuthStore = create<AuthState>((set, get) => ({
  hydrated: false,
  isAuthenticated: false,
  rememberMe: true,
  user: null,
  business: null,
  authMode: 'offline',
  loading: false,
  error: null,

  hydrate: async () => {
    try {
      await loadSupabaseConfig();
      const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          user?: UserProfile;
          business?: BusinessProfile | null;
          rememberMe?: boolean;
          authMode?: 'supabase' | 'offline';
        };
        if (parsed.user) {
          const resolvedBusiness =
            parsed.business ?? buildDefaultPersonalBusiness(parsed.user);
          set({
            hydrated: true,
            isAuthenticated: true,
            user: parsed.user,
            business: resolvedBusiness,
            rememberMe: parsed.rememberMe ?? true,
            authMode: parsed.authMode ?? 'offline',
          });
          return;
        }
      }
    } catch {
      // Fall through cleanly
    }
    set({ hydrated: true });
  },

  login: async ({ email, password, rememberMe }) => {
    set({ loading: true, error: null });
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const supabase = getSupabaseClient();
      if (supabase && isSupabaseConfigured()) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error || !data.user) {
          const msg = error?.message ?? 'Invalid email or password.';
          set({ loading: false, error: msg });
          return { ok: false, error: msg };
        }

        const user: UserProfile = {
          id: data.user.id,
          fullName:
            (data.user.user_metadata?.full_name as string | undefined) ||
            normalizedEmail.split('@')[0],
          email: normalizedEmail,
          mobile: (data.user.user_metadata?.mobile as string | undefined) || '',
          role: 'owner',
        };

        // Load existing business if any
        const { data: bizRow } = await supabase
          .from('businesses')
          .select('*')
          .limit(1)
          .maybeSingle();

        const business: BusinessProfile = bizRow
          ? {
              id: bizRow.id,
              ownerId: bizRow.owner_id,
              name: bizRow.name,
              ownerName: bizRow.owner_name,
              mobile: bizRow.mobile,
              email: bizRow.email ?? '',
              address: bizRow.address ?? '',
              state: bizRow.state ?? '',
              pinCode: bizRow.pin_code ?? '',
              gstin: bizRow.gstin ?? '',
              logoUrl: bizRow.logo_url ?? undefined,
              signatureUrl: bizRow.signature_url ?? undefined,
              createdAt: bizRow.created_at,
            }
          : buildDefaultPersonalBusiness(user);

        await persistSession({
          user,
          business,
          rememberMe,
          authMode: 'supabase',
        });

        set({
          loading: false,
          isAuthenticated: true,
          rememberMe,
          user,
          business,
          authMode: 'supabase',
        });
        return { ok: true };
      }

      // Offline local account authentication (strict password check)
      const accounts = await readLocalAccounts();
      const match = accounts.find(a => a.email === normalizedEmail);
      if (!match || match.password !== password) {
        const msg =
          'Invalid email or password. Register first if you are a new user.';
        set({ loading: false, error: msg });
        return { ok: false, error: msg };
      }

      const user: UserProfile = {
        id: match.id,
        fullName: match.fullName,
        email: match.email,
        mobile: match.mobile,
        role: 'owner',
        defaultBusinessId: match.business?.id,
      };

      const business = match.business ?? buildDefaultPersonalBusiness(user);
      await persistSession({
        user,
        business,
        rememberMe,
        authMode: 'offline',
      });

      set({
        loading: false,
        isAuthenticated: true,
        rememberMe,
        user,
        business,
        authMode: 'offline',
      });
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login failed.';
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  register: async ({ fullName, email, mobile, password }) => {
    set({ loading: true, error: null });
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const supabase = getSupabaseClient();
      if (supabase && isSupabaseConfigured()) {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { full_name: fullName.trim(), mobile: mobile.trim() },
          },
        });
        if (error || !data.user) {
          const msg = error?.message ?? 'Registration failed.';
          set({ loading: false, error: msg });
          return { ok: false, error: msg };
        }

        const user: UserProfile = {
          id: data.user.id,
          fullName: fullName.trim(),
          email: normalizedEmail,
          mobile: mobile.trim(),
          role: 'owner',
        };

        const defaultBiz = buildDefaultPersonalBusiness(user);
        await persistSession({
          user,
          business: defaultBiz,
          rememberMe: true,
          authMode: 'supabase',
        });

        set({
          loading: false,
          isAuthenticated: true,
          rememberMe: true,
          user,
          business: defaultBiz,
          authMode: 'supabase',
        });
        return { ok: true };
      }

      const accounts = await readLocalAccounts();
      if (accounts.some(a => a.email === normalizedEmail)) {
        const msg = 'An account with this email already exists.';
        set({ loading: false, error: msg });
        return { ok: false, error: msg };
      }

      const newAccount: StoredLocalAccount = {
        id: generateUuid(),
        fullName: fullName.trim(),
        email: normalizedEmail,
        mobile: mobile.trim(),
        password,
      };
      await writeLocalAccounts([...accounts, newAccount]);

      const user: UserProfile = {
        id: newAccount.id,
        fullName: newAccount.fullName,
        email: newAccount.email,
        mobile: newAccount.mobile,
        role: 'owner',
      };

      const defaultBiz = buildDefaultPersonalBusiness(user);
      await persistSession({
        user,
        business: defaultBiz,
        rememberMe: true,
        authMode: 'offline',
      });

      set({
        loading: false,
        isAuthenticated: true,
        rememberMe: true,
        user,
        business: defaultBiz,
        authMode: 'offline',
      });
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  requestPasswordReset: async email => {
    const normalizedEmail = email.trim().toLowerCase();
    const supabase = getSupabaseClient();
    if (supabase && isSupabaseConfigured()) {
      const { error } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
      );
      if (error) {
        return { ok: false, message: error.message };
      }
      return {
        ok: true,
        message: 'Password reset link sent to your registered email via Supabase.',
      };
    }

    const accounts = await readLocalAccounts();
    if (!accounts.some(a => a.email === normalizedEmail)) {
      return {
        ok: false,
        message: 'No account found with this email address.',
      };
    }
    return {
      ok: true,
      message:
        'Account verified in offline mode. You can now set a new password on the Reset Password screen.',
    };
  },

  resetPassword: async (email, newPassword) => {
    const normalizedEmail = email.trim().toLowerCase();
    const supabase = getSupabaseClient();
    if (supabase && isSupabaseConfigured()) {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    }

    const accounts = await readLocalAccounts();
    const idx = accounts.findIndex(a => a.email === normalizedEmail);
    if (idx === -1) {
      return { ok: false, error: 'Account not found for this email.' };
    }
    accounts[idx] = { ...accounts[idx], password: newPassword };
    await writeLocalAccounts(accounts);
    return { ok: true };
  },

  registerBusiness: async params => {
    const { user, rememberMe, authMode } = get();
    if (!user) {
      return { ok: false, error: 'Please log in first.' };
    }

    set({ loading: true, error: null });
    try {
      let businessId = generateUuid();
      const supabase = getSupabaseClient();
      if (supabase && isSupabaseConfigured() && authMode === 'supabase') {
        const { data, error } = await supabase.rpc('bootstrap_business', {
          p_name: params.name.trim(),
          p_owner_name: params.ownerName.trim(),
          p_mobile: params.mobile.trim(),
          p_email: params.email.trim(),
          p_address: params.address.trim(),
          p_state: params.state?.trim() ?? '',
          p_pin_code: params.pinCode?.trim() ?? '',
          p_gstin: params.gstin.trim().toUpperCase(),
          p_logo_url: params.logoUrl ?? null,
        });
        if (!error && typeof data === 'string') {
          businessId = data;
        } else if (
          error &&
          !error.message.includes('bootstrap_business') &&
          !error.message.includes('schema cache')
        ) {
          set({ loading: false, error: error.message });
          return { ok: false, error: error.message };
        }
      }

      const business: BusinessProfile = {
        id: businessId,
        ownerId: user.id,
        name: params.name.trim(),
        ownerName: params.ownerName.trim(),
        mobile: params.mobile.trim(),
        email: params.email.trim(),
        address: params.address.trim(),
        state: params.state?.trim() ?? '',
        pinCode: params.pinCode?.trim() ?? '',
        gstin: params.gstin.trim().toUpperCase(),
        logoUrl: params.logoUrl,
        createdAt: new Date().toISOString(),
      };

      // Update local account record too
      const accounts = await readLocalAccounts();
      const updatedAccounts = accounts.map(acc =>
        acc.id === user.id ? { ...acc, business } : acc,
      );
      await writeLocalAccounts(updatedAccounts);

      const updatedUser: UserProfile = {
        ...user,
        defaultBusinessId: business.id,
      };

      await persistSession({
        user: updatedUser,
        business,
        rememberMe,
        authMode,
      });

      set({
        loading: false,
        user: updatedUser,
        business,
      });
      return { ok: true, business };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Business registration failed.';
      set({ loading: false, error: msg });
      return { ok: false, error: msg };
    }
  },

  updateBusinessProfile: async patch => {
    const { user, business, rememberMe, authMode } = get();
    if (!user || !business) {
      return;
    }
    const updated: BusinessProfile = { ...business, ...patch };
    const accounts = await readLocalAccounts();
    await writeLocalAccounts(
      accounts.map(acc =>
        acc.id === user.id ? { ...acc, business: updated } : acc,
      ),
    );
    await persistSession({
      user,
      business: updated,
      rememberMe,
      authMode,
    });
    set({ business: updated });
  },

  updateUserProfile: async patch => {
    const { user, business, rememberMe, authMode } = get();
    if (!user) {
      return;
    }
    const updated: UserProfile = { ...user, ...patch };
    const accounts = await readLocalAccounts();
    await writeLocalAccounts(
      accounts.map(acc =>
        acc.id === user.id
          ? {
              ...acc,
              fullName: updated.fullName,
              mobile: updated.mobile,
            }
          : acc,
      ),
    );
    await persistSession({
      user: updated,
      business,
      rememberMe,
      authMode,
    });
    set({ user: updated });
  },

  continuePersonalMode: async () => {
    const personalUser: UserProfile = {
      id: 'personal-local-user',
      fullName: 'Nikunj Koshti',
      email: 'personal@nktechnologies.local',
      mobile: '63519 62294 / 84011 89346',
      role: 'owner',
      defaultBusinessId: 'personal-nk-business',
    };
    const personalBusiness = buildDefaultPersonalBusiness(personalUser);
    await persistSession({
      user: personalUser,
      business: personalBusiness,
      rememberMe: true,
      authMode: 'offline',
    });
    set({
      loading: false,
      isAuthenticated: true,
      rememberMe: true,
      user: personalUser,
      business: personalBusiness,
      authMode: 'offline',
      error: null,
    });
  },

  logout: async () => {
    const supabase = getSupabaseClient();
    if (supabase && isSupabaseConfigured()) {
      await supabase.auth.signOut().catch(() => {});
    }
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    set({
      isAuthenticated: false,
      user: null,
      business: null,
      error: null,
    });
  },

  clearError: () => set({ error: null }),
}));
