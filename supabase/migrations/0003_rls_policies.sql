-- Printer Business Pro - Migration 0003: Row Level Security (RLS) Policies
-- Strict multi-tenant business isolation across all 23 tables

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repair_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repair_job_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.repair_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- 1. profiles: users manage only their own profile
CREATE POLICY "profiles_select_own" ON public.profiles
  FOR SELECT USING (id = auth.uid());
CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "profiles_insert_own" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- 2. businesses: members can view, owners/admins can update
CREATE POLICY "businesses_select_member" ON public.businesses
  FOR SELECT USING (public.is_business_member(id) OR owner_id = auth.uid());
CREATE POLICY "businesses_insert_owner" ON public.businesses
  FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "businesses_update_admin" ON public.businesses
  FOR UPDATE USING (public.has_business_role(id, ARRAY['owner', 'admin']));

-- 3. business_members: members can view own business team; owners/admins manage
CREATE POLICY "business_members_select" ON public.business_members
  FOR SELECT USING (public.is_business_member(business_id) OR user_id = auth.uid());
CREATE POLICY "business_members_manage_admin" ON public.business_members
  FOR ALL USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- 4. business_settings: members read, owners/admins update
CREATE POLICY "business_settings_select" ON public.business_settings
  FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "business_settings_update_admin" ON public.business_settings
  FOR UPDATE USING (public.has_business_role(business_id, ARRAY['owner', 'admin']))
  WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin']));

-- 5. Repair Jobs: owners/admins/staff access all; technicians access assigned jobs
CREATE POLICY "repair_jobs_select" ON public.repair_jobs
  FOR SELECT USING (
    public.has_business_role(business_id, ARRAY['owner', 'admin', 'staff'])
    OR (
      public.has_business_role(business_id, ARRAY['technician'])
      AND technician_id IN (SELECT id FROM public.technicians WHERE user_id = auth.uid())
    )
  );
CREATE POLICY "repair_jobs_insert" ON public.repair_jobs
  FOR INSERT WITH CHECK (public.has_business_role(business_id, ARRAY['owner', 'admin', 'staff']));
CREATE POLICY "repair_jobs_update" ON public.repair_jobs
  FOR UPDATE USING (
    public.has_business_role(business_id, ARRAY['owner', 'admin', 'staff'])
    OR (
      public.has_business_role(business_id, ARRAY['technician'])
      AND technician_id IN (SELECT id FROM public.technicians WHERE user_id = auth.uid())
    )
  );

-- 6. Repair History & Parts
CREATE POLICY "repair_history_select" ON public.repair_job_status_history
  FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "repair_history_insert" ON public.repair_job_status_history
  FOR INSERT WITH CHECK (public.is_business_member(business_id));

CREATE POLICY "repair_parts_select" ON public.repair_parts
  FOR SELECT USING (public.is_business_member(business_id));
CREATE POLICY "repair_parts_write" ON public.repair_parts
  FOR ALL USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

-- 7. Financial tables (sales, sale_items, invoices, payments, purchases, purchase_items, expenses)
-- Owners, Admins, and Staff only (Technicians cannot alter financial records)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'sales', 'sale_items', 'invoices', 'payments', 'purchases', 'purchase_items', 'expenses'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY "%I_select_staff" ON public.%I
         FOR SELECT USING (public.has_business_role(business_id, ARRAY[''owner'', ''admin'', ''staff'']));
       CREATE POLICY "%I_write_staff" ON public.%I
         FOR INSERT WITH CHECK (public.has_business_role(business_id, ARRAY[''owner'', ''admin'', ''staff'']));
       CREATE POLICY "%I_update_admin" ON public.%I
         FOR UPDATE USING (public.has_business_role(business_id, ARRAY[''owner'', ''admin'', ''staff'']));',
      tbl, tbl, tbl, tbl, tbl, tbl
    );
  END LOOP;
END $$;

-- 8. Operational tables (customers, suppliers, categories, products, stock_movements, technicians)
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'customers', 'suppliers', 'categories', 'products', 'stock_movements', 'technicians'
  ] LOOP
    EXECUTE format(
      'CREATE POLICY "%I_select_member" ON public.%I
         FOR SELECT USING (public.is_business_member(business_id));
       CREATE POLICY "%I_write_staff" ON public.%I
         FOR ALL USING (public.has_business_role(business_id, ARRAY[''owner'', ''admin'', ''staff'']))
         WITH CHECK (public.has_business_role(business_id, ARRAY[''owner'', ''admin'', ''staff'']));',
      tbl, tbl, tbl, tbl
    );
  END LOOP;
END $$;

-- 9. Audit Logs, Sync Logs, Notifications
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
  FOR SELECT USING (public.has_business_role(business_id, ARRAY['owner', 'admin']));
CREATE POLICY "audit_logs_insert_member" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_business_member(business_id));

CREATE POLICY "sync_logs_member" ON public.sync_logs
  FOR ALL USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));

CREATE POLICY "notifications_member" ON public.notifications
  FOR ALL USING (public.is_business_member(business_id))
  WITH CHECK (public.is_business_member(business_id));
