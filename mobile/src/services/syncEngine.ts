import type { SyncQueueItem } from '../types/models';
import { getSupabaseClient, isSupabaseConfigured } from './supabase';

export interface SyncRunResult {
  syncedIds: string[];
  failedItems: Array<{ id: string; error: string }>;
  skippedOffline: boolean;
  syncedAt: string;
}

/**
 * SQLite schema DDL mirror kept in sync with Supabase tables so native SQLite
 * adapters can initialize local relational tables cleanly.
 */
export const OFFLINE_SQLITE_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS sync_queue (
    id TEXT PRIMARY KEY,
    idempotency_key TEXT UNIQUE NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    operation TEXT NOT NULL,
    payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    retry_count INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS kv_snapshot (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );`,
];

export async function processSyncQueue(
  businessId: string,
  queue: SyncQueueItem[],
): Promise<SyncRunResult> {
  const now = new Date().toISOString();
  const pending = queue.filter(
    item => item.status === 'pending' || item.status === 'failed',
  );

  if (pending.length === 0) {
    return { syncedIds: [], failedItems: [], skippedOffline: false, syncedAt: now };
  }

  if (!isSupabaseConfigured()) {
    return {
      syncedIds: [],
      failedItems: [],
      skippedOffline: true,
      syncedAt: now,
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      syncedIds: [],
      failedItems: [],
      skippedOffline: true,
      syncedAt: now,
    };
  }

  const syncedIds: string[] = [];
  const failedItems: Array<{ id: string; error: string }> = [];

  for (const item of pending) {
    try {
      if (item.operation === 'finalize_sale') {
        const { error } = await supabase.rpc('finalize_sale_atomic', {
          p_business_id: businessId,
          p_payload: { ...item.payload, idempotency_key: item.idempotencyKey },
        });
        if (error) {
          throw new Error(error.message);
        }
      } else if (item.operation === 'finalize_purchase') {
        const { error } = await supabase.rpc('finalize_purchase_atomic', {
          p_business_id: businessId,
          p_payload: { ...item.payload, idempotency_key: item.idempotencyKey },
        });
        if (error) {
          throw new Error(error.message);
        }
      } else if (item.operation === 'create_repair_job') {
        const { error } = await supabase.rpc('create_repair_job_atomic', {
          p_business_id: businessId,
          p_payload: { ...item.payload, idempotency_key: item.idempotencyKey },
        });
        if (error) {
          throw new Error(error.message);
        }
      } else {
        const { error } = await supabase.from(item.entityType).upsert({
          ...item.payload,
          business_id: businessId,
          idempotency_key: item.idempotencyKey,
        });
        if (error) {
          throw new Error(error.message);
        }
      }
      syncedIds.push(item.id);
    } catch (err) {
      failedItems.push({
        id: item.id,
        error: err instanceof Error ? err.message : 'Unknown sync error',
      });
    }
  }

  return {
    syncedIds,
    failedItems,
    skippedOffline: false,
    syncedAt: now,
  };
}
