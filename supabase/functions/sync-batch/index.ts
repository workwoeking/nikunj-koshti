// Supabase Edge Function: sync-batch
// Handles idempotent offline queue synchronization with conflict checks.
// Deploy via: supabase functions deploy sync-batch

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

interface SyncOperation {
  idempotency_key: string;
  entity_type: string;
  operation: 'upsert' | 'finalize_sale' | 'finalize_purchase' | 'create_repair_job';
  payload: Record<string, unknown>;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';

  // Uses the caller's JWT so all RLS policies remain strictly enforced!
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData.user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json();
  const businessId: string = body.business_id;
  const operations: SyncOperation[] = Array.isArray(body.operations) ? body.operations : [];

  const results: Array<{ idempotency_key: string; status: string; error?: string }> = [];

  for (const op of operations) {
    try {
      if (op.operation === 'finalize_sale') {
        const { error } = await supabase.rpc('finalize_sale_atomic', {
          p_business_id: businessId,
          p_payload: { ...op.payload, idempotency_key: op.idempotency_key },
        });
        if (error) throw error;
      } else if (op.operation === 'finalize_purchase') {
        const { error } = await supabase.rpc('finalize_purchase_atomic', {
          p_business_id: businessId,
          p_payload: { ...op.payload, idempotency_key: op.idempotency_key },
        });
        if (error) throw error;
      } else if (op.operation === 'create_repair_job') {
        const { error } = await supabase.rpc('create_repair_job_atomic', {
          p_business_id: businessId,
          p_payload: { ...op.payload, idempotency_key: op.idempotency_key },
        });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from(op.entity_type)
          .upsert({ ...op.payload, business_id: businessId, idempotency_key: op.idempotency_key });
        if (error) throw error;
      }

      results.push({ idempotency_key: op.idempotency_key, status: 'synced' });
    } catch (err) {
      results.push({
        idempotency_key: op.idempotency_key,
        status: 'failed',
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return new Response(JSON.stringify({ synced_at: new Date().toISOString(), results }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
