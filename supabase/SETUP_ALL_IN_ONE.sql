-- ==========================================
-- FILE: 0001_initial_schema.sql
-- ==========================================
-- Printer Business Pro - Migration 0001: Core Normalized Schema (23 Tables)
-- PostgreSQL / Supabase

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 1. profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  mobile TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  default_business_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. businesses
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT '',
  pin_code TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  logo_url TEXT,
  signature_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_default_business_fk
  FOREIGN KEY (default_business_id) REFERENCES public.businesses(id) ON DELETE SET NULL;

-- 3. business_members
CREATE TABLE IF NOT EXISTS public.business_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'staff', 'technician')),
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, user_id)
);

-- 4. customers
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL DEFAULT '',
  opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  current_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

-- 5. suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  contact_person TEXT NOT NULL DEFAULT '',
  mobile TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  gstin TEXT NOT NULL DEFAULT '',
  opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  current_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

-- 6. categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, name)
);

-- 7. products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  sku TEXT NOT NULL DEFAULT '',
  barcode TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT '',
  purchase_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (purchase_price >= 0),
  selling_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 18 CHECK (gst_rate >= 0 AND gst_rate <= 100),
  hsn_code TEXT NOT NULL DEFAULT '',
  opening_stock NUMERIC(14,3) NOT NULL DEFAULT 0,
  current_stock NUMERIC(14,3) NOT NULL DEFAULT 0,
  min_stock NUMERIC(14,3) NOT NULL DEFAULT 5 CHECK (min_stock >= 0),
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

-- 8. purchases
CREATE TABLE IF NOT EXISTS public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  purchase_invoice_number TEXT NOT NULL,
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  paid_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (due_amount >= 0),
  payment_status TEXT NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('paid', 'partial', 'unpaid')),
  status TEXT NOT NULL DEFAULT 'finalized' CHECK (status IN ('draft', 'finalized', 'cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, supplier_id, purchase_invoice_number),
  UNIQUE (business_id, idempotency_key)
);

-- 9. purchase_items
CREATE TABLE IF NOT EXISTS public.purchase_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  purchase_id UUID NOT NULL REFERENCES public.purchases(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  product_name TEXT NOT NULL,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (gst_rate >= 0 AND gst_rate <= 100),
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(14,2) NOT NULL CHECK (total_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. technicians
CREATE TABLE IF NOT EXISTS public.technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  specialization TEXT NOT NULL DEFAULT 'General Printer Repair',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. repair_jobs
CREATE TABLE IF NOT EXISTS public.repair_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  job_number TEXT NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_mobile TEXT NOT NULL,
  printer_brand TEXT NOT NULL,
  printer_model TEXT NOT NULL,
  serial_number TEXT NOT NULL DEFAULT '',
  printer_type TEXT NOT NULL DEFAULT 'Inkjet',
  printer_condition TEXT NOT NULL DEFAULT '',
  complaint TEXT NOT NULL,
  problem_description TEXT NOT NULL DEFAULT '',
  accessories_received TEXT NOT NULL DEFAULT '',
  technician_id UUID REFERENCES public.technicians(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'received' CHECK (
    status IN (
      'received',
      'under_inspection',
      'waiting_for_parts',
      'in_repair',
      'ready',
      'delivered',
      'cancelled'
    )
  ),
  estimated_cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (estimated_cost >= 0),
  labor_charges NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (labor_charges >= 0),
  parts_total NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (parts_total >= 0),
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  final_cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (final_cost >= 0),
  advance_payment NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (advance_payment >= 0),
  remaining_payment NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (remaining_payment >= 0),
  expected_delivery_date DATE,
  delivered_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, job_number),
  UNIQUE (business_id, idempotency_key)
);

-- 12. repair_job_status_history
CREATE TABLE IF NOT EXISTS public.repair_job_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  repair_job_id UUID NOT NULL REFERENCES public.repair_jobs(id) ON DELETE CASCADE,
  old_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. repair_parts
CREATE TABLE IF NOT EXISTS public.repair_parts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  repair_job_id UUID NOT NULL REFERENCES public.repair_jobs(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  part_name TEXT NOT NULL,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  unit_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (unit_price >= 0),
  total_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_price >= 0),
  stock_deducted BOOLEAN NOT NULL DEFAULT FALSE,
  added_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. sales
CREATE TABLE IF NOT EXISTS public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',
  customer_mobile TEXT NOT NULL DEFAULT '',
  customer_gstin TEXT NOT NULL DEFAULT '',
  business_gstin TEXT NOT NULL DEFAULT '',
  invoice_number TEXT NOT NULL,
  invoice_type TEXT NOT NULL DEFAULT 'gst' CHECK (invoice_type IN ('gst', 'non_gst')),
  sale_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_interstate BOOLEAN NOT NULL DEFAULT FALSE,
  subtotal NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  item_discount_total NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (item_discount_total >= 0),
  invoice_discount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (invoice_discount >= 0),
  taxable_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (taxable_amount >= 0),
  cgst_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  total_tax NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (total_tax >= 0),
  additional_charges NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (additional_charges >= 0),
  grand_total NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (grand_total >= 0),
  amount_received NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (amount_received >= 0),
  balance_due NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (balance_due >= 0),
  refunded_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'bank_transfer', 'credit', 'partial')),
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'partial', 'unpaid')),
  status TEXT NOT NULL DEFAULT 'finalized' CHECK (status IN ('draft', 'finalized', 'cancelled', 'refunded')),
  notes TEXT NOT NULL DEFAULT '',
  terms TEXT NOT NULL DEFAULT '',
  finalized_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancel_reason TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, invoice_number),
  UNIQUE (business_id, idempotency_key)
);

-- 15. sale_items
CREATE TABLE IF NOT EXISTS public.sale_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL DEFAULT 'product' CHECK (item_type IN ('product', 'service', 'repair')),
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  repair_job_id UUID REFERENCES public.repair_jobs(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  hsn_sac_code TEXT NOT NULL DEFAULT '',
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(14,2) NOT NULL CHECK (unit_price >= 0),
  cost_price NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  gst_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (gst_rate >= 0 AND gst_rate <= 100),
  taxable_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (taxable_amount >= 0),
  cgst_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  line_total NUMERIC(14,2) NOT NULL CHECK (line_total >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. invoices (immutable snapshot & document record)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  sale_id UUID REFERENCES public.sales(id) ON DELETE RESTRICT,
  repair_job_id UUID REFERENCES public.repair_jobs(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL,
  invoice_type TEXT NOT NULL CHECK (invoice_type IN ('gst', 'non_gst', 'repair_job_card', 'credit_note')),
  status TEXT NOT NULL DEFAULT 'finalized' CHECK (status IN ('finalized', 'cancelled', 'refunded')),
  pdf_url TEXT,
  thermal_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, invoice_number)
);

-- 17. payments
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  reference_number TEXT NOT NULL,
  party_type TEXT NOT NULL CHECK (party_type IN ('customer', 'supplier')),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  sale_id UUID REFERENCES public.sales(id) ON DELETE SET NULL,
  purchase_id UUID REFERENCES public.purchases(id) ON DELETE SET NULL,
  repair_job_id UUID REFERENCES public.repair_jobs(id) ON DELETE SET NULL,
  direction TEXT NOT NULL CHECK (direction IN ('in', 'out')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('cash', 'upi', 'bank_transfer', 'credit', 'partial')),
  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'reversed', 'refunded')),
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

-- 18. expenses
CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'shop_rent',
      'electricity',
      'salary',
      'transport',
      'repair_tools',
      'office_expenses',
      'other'
    )
  ),
  amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  payment_mode TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash', 'upi', 'bank_transfer')),
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL DEFAULT '',
  attachment_url TEXT,
  idempotency_key TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

-- 19. stock_movements
CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  movement_type TEXT NOT NULL CHECK (
    movement_type IN (
      'opening',
      'stock_in',
      'stock_out',
      'sale',
      'purchase',
      'repair_part',
      'adjustment',
      'sale_cancel',
      'purchase_cancel'
    )
  ),
  quantity_change NUMERIC(14,3) NOT NULL,
  previous_stock NUMERIC(14,3) NOT NULL,
  new_stock NUMERIC(14,3) NOT NULL,
  unit_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  reference_type TEXT NOT NULL DEFAULT '',
  reference_id UUID,
  note TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 20. business_settings
CREATE TABLE IF NOT EXISTS public.business_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL UNIQUE REFERENCES public.businesses(id) ON DELETE CASCADE,
  invoice_prefix TEXT NOT NULL DEFAULT 'PBP-',
  next_invoice_number INTEGER NOT NULL DEFAULT 1001 CHECK (next_invoice_number >= 1),
  repair_job_prefix TEXT NOT NULL DEFAULT 'JOB-',
  next_repair_job_number INTEGER NOT NULL DEFAULT 1001 CHECK (next_repair_job_number >= 1),
  invoice_footer TEXT NOT NULL DEFAULT 'Thank you for your business!',
  terms_and_conditions TEXT NOT NULL DEFAULT 'Goods once sold will not be taken back. Repair warranty applies to replaced parts only.',
  default_gst_rate NUMERIC(5,2) NOT NULL DEFAULT 18 CHECK (default_gst_rate >= 0 AND default_gst_rate <= 100),
  default_invoice_type TEXT NOT NULL DEFAULT 'gst' CHECK (default_invoice_type IN ('gst', 'non_gst')),
  allow_negative_stock BOOLEAN NOT NULL DEFAULT FALSE,
  currency_code TEXT NOT NULL DEFAULT 'INR',
  date_format TEXT NOT NULL DEFAULT 'DD/MM/YYYY',
  printer_paper_size TEXT NOT NULL DEFAULT '80mm' CHECK (printer_paper_size IN ('58mm', '80mm', 'a4')),
  bluetooth_printer_name TEXT NOT NULL DEFAULT '',
  bluetooth_printer_address TEXT NOT NULL DEFAULT '',
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 21. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  action TEXT NOT NULL,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. sync_logs
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  device_id TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  operation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'synced' CHECK (status IN ('pending', 'synced', 'failed', 'conflict')),
  error_message TEXT NOT NULL DEFAULT '',
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (business_id, idempotency_key)
);

-- 23. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (
    type IN (
      'repair_received',
      'repair_ready',
      'repair_delivered',
      'payment_received',
      'payment_pending',
      'low_stock',
      'sync_failure',
      'system'
    )
  ),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_business_members_user ON public.business_members(user_id, business_id);
CREATE INDEX IF NOT EXISTS idx_customers_business_name ON public.customers(business_id, name);
CREATE INDEX IF NOT EXISTS idx_customers_business_mobile ON public.customers(business_id, mobile);
CREATE INDEX IF NOT EXISTS idx_suppliers_business_name ON public.suppliers(business_id, name);
CREATE INDEX IF NOT EXISTS idx_products_business_name ON public.products(business_id, name);
CREATE INDEX IF NOT EXISTS idx_products_business_barcode ON public.products(business_id, barcode);
CREATE INDEX IF NOT EXISTS idx_products_business_low_stock ON public.products(business_id, current_stock, min_stock);
CREATE INDEX IF NOT EXISTS idx_purchases_business_date ON public.purchases(business_id, purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_sales_business_date ON public.sales(business_id, sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_sales_business_customer ON public.sales(business_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale ON public.sale_items(sale_id);
CREATE INDEX IF NOT EXISTS idx_repair_jobs_business_status ON public.repair_jobs(business_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_repair_jobs_technician ON public.repair_jobs(business_id, technician_id);
CREATE INDEX IF NOT EXISTS idx_repair_parts_job ON public.repair_parts(repair_job_id);
CREATE INDEX IF NOT EXISTS idx_payments_business_date ON public.payments(business_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_business_date ON public.expenses(business_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON public.stock_movements(business_id, product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_business_unread ON public.notifications(business_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_business_created ON public.audit_logs(business_id, created_at DESC);

-- Updated_at triggers
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'businesses', 'business_members', 'customers', 'suppliers',
    'categories', 'products', 'purchases', 'technicians', 'repair_jobs',
    'sales', 'payments', 'expenses', 'business_settings'
  ] LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;
       CREATE TRIGGER trg_%I_updated_at
       BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl, tbl, tbl
    );
  END LOOP;
END $$;


-- ==========================================
-- FILE: 0002_functions_and_triggers.sql
-- ==========================================
-- Printer Business Pro - Migration 0002: Helper Functions, Immutability & Atomic RPCs

-- Membership & Role Helpers (SECURITY DEFINER to avoid recursive RLS)
CREATE OR REPLACE FUNCTION public.is_business_member(p_business_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = p_business_id
      AND bm.user_id = auth.uid()
      AND bm.is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.get_business_role(p_business_id UUID)
RETURNS TEXT
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT bm.role
  FROM public.business_members bm
  WHERE bm.business_id = p_business_id
    AND bm.user_id = auth.uid()
    AND bm.is_active = TRUE
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_business_role(p_business_id UUID, p_roles TEXT[])
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = p_business_id
      AND bm.user_id = auth.uid()
      AND bm.is_active = TRUE
      AND bm.role = ANY(p_roles)
  );
$$;

-- Auto-create profile on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, mobile)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'mobile', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Enforce immutability of finalized invoices/sales (only allow payment tracking, cancellation, or refund)
CREATE OR REPLACE FUNCTION public.enforce_sale_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status IN ('finalized', 'cancelled', 'refunded') THEN
    IF NEW.invoice_number <> OLD.invoice_number
       OR NEW.grand_total <> OLD.grand_total
       OR NEW.subtotal <> OLD.subtotal
       OR NEW.taxable_amount <> OLD.taxable_amount
       OR NEW.total_tax <> OLD.total_tax
       OR NEW.invoice_type <> OLD.invoice_type
       OR NEW.sale_date <> OLD.sale_date THEN
      RAISE EXCEPTION 'Finalized invoice financial totals are immutable. Use cancellation or refund workflows.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sales_immutability ON public.sales;
CREATE TRIGGER trg_sales_immutability
BEFORE UPDATE ON public.sales
FOR EACH ROW EXECUTE FUNCTION public.enforce_sale_immutability();

-- Bootstrap a new business with owner membership, default settings, and 9 printer categories
CREATE OR REPLACE FUNCTION public.bootstrap_business(
  p_name TEXT,
  p_owner_name TEXT,
  p_mobile TEXT,
  p_email TEXT DEFAULT '',
  p_address TEXT DEFAULT '',
  p_state TEXT DEFAULT '',
  p_pin_code TEXT DEFAULT '',
  p_gstin TEXT DEFAULT '',
  p_logo_url TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_business_id UUID;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  INSERT INTO public.businesses (
    owner_id, name, owner_name, mobile, email, address, state, pin_code, gstin, logo_url
  ) VALUES (
    v_user_id, p_name, p_owner_name, p_mobile, p_email, p_address, p_state, p_pin_code, p_gstin, p_logo_url
  )
  RETURNING id INTO v_business_id;

  INSERT INTO public.business_members (business_id, user_id, role, is_active)
  VALUES (v_business_id, v_user_id, 'owner', TRUE);

  INSERT INTO public.business_settings (business_id)
  VALUES (v_business_id);

  UPDATE public.profiles
  SET default_business_id = v_business_id
  WHERE id = v_user_id;

  INSERT INTO public.categories (business_id, name, slug, is_system)
  VALUES
    (v_business_id, 'Printers', 'printers', TRUE),
    (v_business_id, 'Ink', 'ink', TRUE),
    (v_business_id, 'Toner', 'toner', TRUE),
    (v_business_id, 'Cartridges', 'cartridges', TRUE),
    (v_business_id, 'Printer Accessories', 'printer-accessories', TRUE),
    (v_business_id, 'Spare Parts', 'spare-parts', TRUE),
    (v_business_id, 'Cables', 'cables', TRUE),
    (v_business_id, 'Paper', 'paper', TRUE),
    (v_business_id, 'Other Products', 'other-products', TRUE)
  ON CONFLICT (business_id, name) DO NOTHING;

  RETURN v_business_id;
END;
$$;

-- Atomic Sale & Invoice Finalization RPC (with stock deduction, idempotency, payment, ledger, low stock alert)
CREATE OR REPLACE FUNCTION public.finalize_sale_atomic(
  p_business_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_idempotency_key TEXT := NULLIF(p_payload ->> 'idempotency_key', '');
  v_existing_sale_id UUID;
  v_settings public.business_settings%ROWTYPE;
  v_invoice_number TEXT;
  v_sale_id UUID;
  v_item JSONB;
  v_product public.products%ROWTYPE;
  v_qty NUMERIC(14,3);
  v_new_stock NUMERIC(14,3);
  v_grand_total NUMERIC(14,2) := COALESCE((p_payload ->> 'grand_total')::NUMERIC, 0);
  v_amount_received NUMERIC(14,2) := COALESCE((p_payload ->> 'amount_received')::NUMERIC, 0);
  v_balance_due NUMERIC(14,2) := GREATEST(v_grand_total - v_amount_received, 0);
  v_payment_status TEXT;
  v_customer_id UUID := NULLIF(p_payload ->> 'customer_id', '')::UUID;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin', 'staff']) THEN
    RAISE EXCEPTION 'Not authorized to create sales for this business';
  END IF;

  -- Idempotency guard
  IF v_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_existing_sale_id
    FROM public.sales
    WHERE business_id = p_business_id AND idempotency_key = v_idempotency_key;

    IF v_existing_sale_id IS NOT NULL THEN
      RETURN jsonb_build_object('sale_id', v_existing_sale_id, 'duplicate', TRUE);
    END IF;
  END IF;

  -- Lock business_settings row for sequential non-duplicate invoice number
  SELECT * INTO v_settings
  FROM public.business_settings
  WHERE business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Business settings not initialized';
  END IF;

  v_invoice_number := COALESCE(
    NULLIF(p_payload ->> 'invoice_number', ''),
    v_settings.invoice_prefix || LPAD(v_settings.next_invoice_number::TEXT, 4, '0')
  );

  UPDATE public.business_settings
  SET next_invoice_number = next_invoice_number + 1
  WHERE business_id = p_business_id;

  v_payment_status := CASE
    WHEN v_balance_due <= 0 THEN 'paid'
    WHEN v_amount_received > 0 THEN 'partial'
    ELSE 'unpaid'
  END;

  INSERT INTO public.sales (
    business_id, customer_id, customer_name, customer_mobile, customer_gstin, business_gstin,
    invoice_number, invoice_type, sale_date, is_interstate,
    subtotal, item_discount_total, invoice_discount, taxable_amount,
    cgst_amount, sgst_amount, igst_amount, total_tax, additional_charges,
    grand_total, amount_received, balance_due, payment_mode, payment_status,
    status, notes, terms, finalized_at, idempotency_key, created_by
  ) VALUES (
    p_business_id,
    v_customer_id,
    COALESCE(p_payload ->> 'customer_name', 'Walk-in Customer'),
    COALESCE(p_payload ->> 'customer_mobile', ''),
    COALESCE(p_payload ->> 'customer_gstin', ''),
    COALESCE(p_payload ->> 'business_gstin', ''),
    v_invoice_number,
    COALESCE(p_payload ->> 'invoice_type', 'gst'),
    COALESCE((p_payload ->> 'sale_date')::DATE, CURRENT_DATE),
    COALESCE((p_payload ->> 'is_interstate')::BOOLEAN, FALSE),
    COALESCE((p_payload ->> 'subtotal')::NUMERIC, 0),
    COALESCE((p_payload ->> 'item_discount_total')::NUMERIC, 0),
    COALESCE((p_payload ->> 'invoice_discount')::NUMERIC, 0),
    COALESCE((p_payload ->> 'taxable_amount')::NUMERIC, 0),
    COALESCE((p_payload ->> 'cgst_amount')::NUMERIC, 0),
    COALESCE((p_payload ->> 'sgst_amount')::NUMERIC, 0),
    COALESCE((p_payload ->> 'igst_amount')::NUMERIC, 0),
    COALESCE((p_payload ->> 'total_tax')::NUMERIC, 0),
    COALESCE((p_payload ->> 'additional_charges')::NUMERIC, 0),
    v_grand_total,
    v_amount_received,
    v_balance_due,
    COALESCE(p_payload ->> 'payment_mode', 'cash'),
    v_payment_status,
    'finalized',
    COALESCE(p_payload ->> 'notes', ''),
    COALESCE(p_payload ->> 'terms', ''),
    NOW(),
    v_idempotency_key,
    v_user_id
  )
  RETURNING id INTO v_sale_id;

  -- Process each line item + atomic stock deduction
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload -> 'items', '[]'::jsonb))
  LOOP
    v_qty := COALESCE((v_item ->> 'quantity')::NUMERIC, 0);

    INSERT INTO public.sale_items (
      business_id, sale_id, item_type, product_id, repair_job_id,
      description, hsn_sac_code, quantity, unit_price, cost_price,
      discount_amount, gst_rate, taxable_amount, cgst_amount, sgst_amount, igst_amount, line_total
    ) VALUES (
      p_business_id,
      v_sale_id,
      COALESCE(v_item ->> 'item_type', 'product'),
      NULLIF(v_item ->> 'product_id', '')::UUID,
      NULLIF(v_item ->> 'repair_job_id', '')::UUID,
      COALESCE(v_item ->> 'description', 'Item'),
      COALESCE(v_item ->> 'hsn_sac_code', ''),
      v_qty,
      COALESCE((v_item ->> 'unit_price')::NUMERIC, 0),
      COALESCE((v_item ->> 'cost_price')::NUMERIC, 0),
      COALESCE((v_item ->> 'discount_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'gst_rate')::NUMERIC, 0),
      COALESCE((v_item ->> 'taxable_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'cgst_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'sgst_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'igst_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'line_total')::NUMERIC, 0)
    );

    IF COALESCE(v_item ->> 'item_type', 'product') = 'product' AND NULLIF(v_item ->> 'product_id', '') IS NOT NULL THEN
      SELECT * INTO v_product
      FROM public.products
      WHERE id = (v_item ->> 'product_id')::UUID AND business_id = p_business_id
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'Product not found: %', v_item ->> 'product_id';
      END IF;

      v_new_stock := v_product.current_stock - v_qty;
      IF v_new_stock < 0 AND NOT v_settings.allow_negative_stock THEN
        RAISE EXCEPTION 'Insufficient stock for product % (available: %, requested: %)',
          v_product.name, v_product.current_stock, v_qty;
      END IF;

      UPDATE public.products SET current_stock = v_new_stock WHERE id = v_product.id;

      INSERT INTO public.stock_movements (
        business_id, product_id, movement_type, quantity_change,
        previous_stock, new_stock, unit_cost, reference_type, reference_id, note, created_by
      ) VALUES (
        p_business_id, v_product.id, 'sale', -v_qty,
        v_product.current_stock, v_new_stock, v_product.purchase_price,
        'sale', v_sale_id, 'Sold via ' || v_invoice_number, v_user_id
      );

      IF v_new_stock <= v_product.min_stock THEN
        INSERT INTO public.notifications (business_id, type, title, body, data)
        VALUES (
          p_business_id, 'low_stock', 'Low Stock Alert',
          v_product.name || ' is low in stock (' || v_new_stock || ' left).',
          jsonb_build_object('product_id', v_product.id, 'current_stock', v_new_stock)
        );
      END IF;
    END IF;
  END LOOP;

  -- Immutable invoice snapshot
  INSERT INTO public.invoices (
    business_id, sale_id, invoice_number, invoice_type, status, snapshot, created_by
  ) VALUES (
    p_business_id, v_sale_id, v_invoice_number, COALESCE(p_payload ->> 'invoice_type', 'gst'),
    'finalized', p_payload, v_user_id
  );

  -- Record payment if received > 0
  IF v_amount_received > 0 THEN
    INSERT INTO public.payments (
      business_id, reference_number, party_type, customer_id, sale_id,
      direction, amount, payment_mode, payment_date, reference_note, created_by
    ) VALUES (
      p_business_id, 'PAY-' || v_invoice_number, 'customer', v_customer_id, v_sale_id,
      'in', v_amount_received, COALESCE(p_payload ->> 'payment_mode', 'cash'),
      COALESCE((p_payload ->> 'sale_date')::DATE, CURRENT_DATE),
      'Payment against ' || v_invoice_number, v_user_id
    );
  END IF;

  -- Update customer outstanding balance if balance_due > 0
  IF v_customer_id IS NOT NULL AND v_balance_due > 0 THEN
    UPDATE public.customers
    SET current_balance = current_balance + v_balance_due
    WHERE id = v_customer_id AND business_id = p_business_id;
  END IF;

  INSERT INTO public.audit_logs (business_id, user_id, entity_type, entity_id, action, new_data)
  VALUES (p_business_id, v_user_id, 'sale', v_sale_id, 'finalize', jsonb_build_object('invoice_number', v_invoice_number, 'grand_total', v_grand_total));

  RETURN jsonb_build_object('sale_id', v_sale_id, 'invoice_number', v_invoice_number, 'duplicate', FALSE);
END;
$$;

-- Atomic Purchase Finalization RPC (increases stock & supplier balance)
CREATE OR REPLACE FUNCTION public.finalize_purchase_atomic(
  p_business_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_idempotency_key TEXT := NULLIF(p_payload ->> 'idempotency_key', '');
  v_existing_id UUID;
  v_purchase_id UUID;
  v_supplier_id UUID := (p_payload ->> 'supplier_id')::UUID;
  v_total NUMERIC(14,2) := COALESCE((p_payload ->> 'total_amount')::NUMERIC, 0);
  v_paid NUMERIC(14,2) := COALESCE((p_payload ->> 'paid_amount')::NUMERIC, 0);
  v_due NUMERIC(14,2) := GREATEST(v_total - v_paid, 0);
  v_item JSONB;
  v_product public.products%ROWTYPE;
  v_qty NUMERIC(14,3);
  v_new_stock NUMERIC(14,3);
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin', 'staff']) THEN
    RAISE EXCEPTION 'Not authorized to record purchases';
  END IF;

  IF v_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_existing_id FROM public.purchases
    WHERE business_id = p_business_id AND idempotency_key = v_idempotency_key;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('purchase_id', v_existing_id, 'duplicate', TRUE);
    END IF;
  END IF;

  INSERT INTO public.purchases (
    business_id, supplier_id, purchase_invoice_number, purchase_date,
    subtotal, discount_amount, tax_amount, total_amount, paid_amount, due_amount,
    payment_status, status, notes, idempotency_key, created_by
  ) VALUES (
    p_business_id,
    v_supplier_id,
    p_payload ->> 'purchase_invoice_number',
    COALESCE((p_payload ->> 'purchase_date')::DATE, CURRENT_DATE),
    COALESCE((p_payload ->> 'subtotal')::NUMERIC, 0),
    COALESCE((p_payload ->> 'discount_amount')::NUMERIC, 0),
    COALESCE((p_payload ->> 'tax_amount')::NUMERIC, 0),
    v_total,
    v_paid,
    v_due,
    CASE WHEN v_due <= 0 THEN 'paid' WHEN v_paid > 0 THEN 'partial' ELSE 'unpaid' END,
    'finalized',
    COALESCE(p_payload ->> 'notes', ''),
    v_idempotency_key,
    v_user_id
  )
  RETURNING id INTO v_purchase_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload -> 'items', '[]'::jsonb))
  LOOP
    v_qty := COALESCE((v_item ->> 'quantity')::NUMERIC, 0);

    INSERT INTO public.purchase_items (
      business_id, purchase_id, product_id, product_name, quantity,
      unit_price, discount_amount, gst_rate, tax_amount, total_amount
    ) VALUES (
      p_business_id, v_purchase_id, (v_item ->> 'product_id')::UUID,
      COALESCE(v_item ->> 'product_name', 'Product'), v_qty,
      COALESCE((v_item ->> 'unit_price')::NUMERIC, 0),
      COALESCE((v_item ->> 'discount_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'gst_rate')::NUMERIC, 0),
      COALESCE((v_item ->> 'tax_amount')::NUMERIC, 0),
      COALESCE((v_item ->> 'total_amount')::NUMERIC, 0)
    );

    SELECT * INTO v_product FROM public.products
    WHERE id = (v_item ->> 'product_id')::UUID AND business_id = p_business_id
    FOR UPDATE;

    v_new_stock := v_product.current_stock + v_qty;
    UPDATE public.products
    SET current_stock = v_new_stock,
        purchase_price = COALESCE((v_item ->> 'unit_price')::NUMERIC, purchase_price)
    WHERE id = v_product.id;

    INSERT INTO public.stock_movements (
      business_id, product_id, movement_type, quantity_change,
      previous_stock, new_stock, unit_cost, reference_type, reference_id, note, created_by
    ) VALUES (
      p_business_id, v_product.id, 'purchase', v_qty,
      v_product.current_stock, v_new_stock, COALESCE((v_item ->> 'unit_price')::NUMERIC, 0),
      'purchase', v_purchase_id, 'Purchased via ' || (p_payload ->> 'purchase_invoice_number'), v_user_id
    );
  END LOOP;

  IF v_paid > 0 THEN
    INSERT INTO public.payments (
      business_id, reference_number, party_type, supplier_id, purchase_id,
      direction, amount, payment_mode, payment_date, reference_note, created_by
    ) VALUES (
      p_business_id, 'SUP-' || (p_payload ->> 'purchase_invoice_number'), 'supplier',
      v_supplier_id, v_purchase_id, 'out', v_paid,
      COALESCE(p_payload ->> 'payment_mode', 'bank_transfer'),
      COALESCE((p_payload ->> 'purchase_date')::DATE, CURRENT_DATE),
      'Supplier payment for purchase ' || (p_payload ->> 'purchase_invoice_number'), v_user_id
    );
  END IF;

  IF v_due > 0 THEN
    UPDATE public.suppliers
    SET current_balance = current_balance + v_due
    WHERE id = v_supplier_id AND business_id = p_business_id;
  END IF;

  RETURN jsonb_build_object('purchase_id', v_purchase_id, 'duplicate', FALSE);
END;
$$;


-- ==========================================
-- FILE: 0003_rls_policies.sql
-- ==========================================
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


-- ==========================================
-- FILE: 0004_storage_buckets.sql
-- ==========================================
-- Printer Business Pro - Migration 0004: Storage Buckets & Access Policies

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('business-logos', 'business-logos', FALSE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('product-images', 'product-images', FALSE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('repair-photos', 'repair-photos', FALSE, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp']),
  ('invoice-pdfs', 'invoice-pdfs', FALSE, 10485760, ARRAY['application/pdf']),
  ('attachments', 'attachments', FALSE, 10485760, ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Objects are stored under "<business_id>/<filename>"
CREATE POLICY "storage_member_read" ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('business-logos', 'product-images', 'repair-photos', 'invoice-pdfs', 'attachments')
    AND public.is_business_member((storage.foldername(name))[1]::UUID)
  );

CREATE POLICY "storage_member_insert" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id IN ('business-logos', 'product-images', 'repair-photos', 'invoice-pdfs', 'attachments')
    AND public.is_business_member((storage.foldername(name))[1]::UUID)
  );

CREATE POLICY "storage_admin_delete" ON storage.objects
  FOR DELETE USING (
    bucket_id IN ('business-logos', 'product-images', 'repair-photos', 'invoice-pdfs', 'attachments')
    AND public.has_business_role((storage.foldername(name))[1]::UUID, ARRAY['owner', 'admin'])
  );


-- ==========================================
-- FILE: 0005_repair_and_payment_rpcs.sql
-- ==========================================
-- Printer Business Pro - Migration 0005: Repair, Payment & Cancellation Atomic RPCs

-- Create Repair Job with unique JOB-XXXX number, initial status history & advance payment
CREATE OR REPLACE FUNCTION public.create_repair_job_atomic(
  p_business_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_idempotency_key TEXT := NULLIF(p_payload ->> 'idempotency_key', '');
  v_existing_id UUID;
  v_settings public.business_settings%ROWTYPE;
  v_job_number TEXT;
  v_job_id UUID;
  v_estimated NUMERIC(14,2) := COALESCE((p_payload ->> 'estimated_cost')::NUMERIC, 0);
  v_advance NUMERIC(14,2) := COALESCE((p_payload ->> 'advance_payment')::NUMERIC, 0);
  v_remaining NUMERIC(14,2) := GREATEST(v_estimated - v_advance, 0);
  v_customer_id UUID := NULLIF(p_payload ->> 'customer_id', '')::UUID;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin', 'staff']) THEN
    RAISE EXCEPTION 'Not authorized to create repair jobs';
  END IF;

  IF v_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_existing_id FROM public.repair_jobs
    WHERE business_id = p_business_id AND idempotency_key = v_idempotency_key;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('repair_job_id', v_existing_id, 'duplicate', TRUE);
    END IF;
  END IF;

  SELECT * INTO v_settings FROM public.business_settings
  WHERE business_id = p_business_id FOR UPDATE;

  v_job_number := COALESCE(
    NULLIF(p_payload ->> 'job_number', ''),
    v_settings.repair_job_prefix || LPAD(v_settings.next_repair_job_number::TEXT, 4, '0')
  );

  UPDATE public.business_settings
  SET next_repair_job_number = next_repair_job_number + 1
  WHERE business_id = p_business_id;

  INSERT INTO public.repair_jobs (
    business_id, job_number, customer_id, customer_name, customer_mobile,
    printer_brand, printer_model, serial_number, printer_type, printer_condition,
    complaint, problem_description, accessories_received, technician_id,
    status, estimated_cost, final_cost, advance_payment, remaining_payment,
    expected_delivery_date, notes, photos, idempotency_key, created_by
  ) VALUES (
    p_business_id,
    v_job_number,
    v_customer_id,
    p_payload ->> 'customer_name',
    p_payload ->> 'customer_mobile',
    p_payload ->> 'printer_brand',
    p_payload ->> 'printer_model',
    COALESCE(p_payload ->> 'serial_number', ''),
    COALESCE(p_payload ->> 'printer_type', 'Inkjet'),
    COALESCE(p_payload ->> 'printer_condition', ''),
    p_payload ->> 'complaint',
    COALESCE(p_payload ->> 'problem_description', ''),
    COALESCE(p_payload ->> 'accessories_received', ''),
    NULLIF(p_payload ->> 'technician_id', '')::UUID,
    'received',
    v_estimated,
    v_estimated,
    v_advance,
    v_remaining,
    NULLIF(p_payload ->> 'expected_delivery_date', '')::DATE,
    COALESCE(p_payload ->> 'notes', ''),
    COALESCE(p_payload -> 'photos', '[]'::jsonb),
    v_idempotency_key,
    v_user_id
  )
  RETURNING id INTO v_job_id;

  INSERT INTO public.repair_job_status_history (
    business_id, repair_job_id, old_status, new_status, note, changed_by
  ) VALUES (
    p_business_id, v_job_id, NULL, 'received', 'Repair job created', v_user_id
  );

  IF v_advance > 0 THEN
    INSERT INTO public.payments (
      business_id, reference_number, party_type, customer_id, repair_job_id,
      direction, amount, payment_mode, payment_date, reference_note, created_by
    ) VALUES (
      p_business_id, 'ADV-' || v_job_number, 'customer', v_customer_id, v_job_id,
      'in', v_advance, COALESCE(p_payload ->> 'payment_mode', 'cash'),
      CURRENT_DATE, 'Advance payment for ' || v_job_number, v_user_id
    );
  END IF;

  INSERT INTO public.notifications (business_id, type, title, body, data)
  VALUES (
    p_business_id, 'repair_received', 'New Repair Job ' || v_job_number,
    (p_payload ->> 'printer_brand') || ' ' || (p_payload ->> 'printer_model') || ' received from ' || (p_payload ->> 'customer_name'),
    jsonb_build_object('repair_job_id', v_job_id, 'job_number', v_job_number)
  );

  RETURN jsonb_build_object('repair_job_id', v_job_id, 'job_number', v_job_number, 'duplicate', FALSE);
END;
$$;

-- Add Spare Part to Repair Job with atomic inventory deduction
CREATE OR REPLACE FUNCTION public.add_repair_part_atomic(
  p_business_id UUID,
  p_repair_job_id UUID,
  p_product_id UUID,
  p_part_name TEXT,
  p_quantity NUMERIC,
  p_unit_price NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_settings public.business_settings%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_unit_cost NUMERIC(14,2) := 0;
  v_total_price NUMERIC(14,2) := ROUND(p_quantity * p_unit_price, 2);
  v_new_stock NUMERIC(14,3);
  v_part_id UUID;
  v_parts_total NUMERIC(14,2);
  v_job public.repair_jobs%ROWTYPE;
BEGIN
  IF NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO v_settings FROM public.business_settings WHERE business_id = p_business_id;

  IF p_product_id IS NOT NULL THEN
    SELECT * INTO v_product FROM public.products
    WHERE id = p_product_id AND business_id = p_business_id FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Spare part product not found';
    END IF;

    v_unit_cost := v_product.purchase_price;
    v_new_stock := v_product.current_stock - p_quantity;

    IF v_new_stock < 0 AND NOT COALESCE(v_settings.allow_negative_stock, FALSE) THEN
      RAISE EXCEPTION 'Insufficient stock for spare part %', v_product.name;
    END IF;

    UPDATE public.products SET current_stock = v_new_stock WHERE id = v_product.id;

    INSERT INTO public.stock_movements (
      business_id, product_id, movement_type, quantity_change,
      previous_stock, new_stock, unit_cost, reference_type, reference_id, note, created_by
    ) VALUES (
      p_business_id, v_product.id, 'repair_part', -p_quantity,
      v_product.current_stock, v_new_stock, v_unit_cost,
      'repair_job', p_repair_job_id, 'Used in repair job', v_user_id
    );
  END IF;

  INSERT INTO public.repair_parts (
    business_id, repair_job_id, product_id, part_name, quantity,
    unit_cost, unit_price, total_price, stock_deducted, added_by
  ) VALUES (
    p_business_id, p_repair_job_id, p_product_id, p_part_name, p_quantity,
    v_unit_cost, p_unit_price, v_total_price, (p_product_id IS NOT NULL), v_user_id
  )
  RETURNING id INTO v_part_id;

  SELECT COALESCE(SUM(total_price), 0) INTO v_parts_total
  FROM public.repair_parts WHERE repair_job_id = p_repair_job_id;

  SELECT * INTO v_job FROM public.repair_jobs WHERE id = p_repair_job_id FOR UPDATE;

  UPDATE public.repair_jobs
  SET parts_total = v_parts_total,
      final_cost = GREATEST(v_parts_total + labor_charges - discount_amount, 0),
      remaining_payment = GREATEST(v_parts_total + labor_charges - discount_amount - advance_payment, 0)
  WHERE id = p_repair_job_id;

  RETURN jsonb_build_object('repair_part_id', v_part_id, 'parts_total', v_parts_total);
END;
$$;

-- Cancel Finalized Sale with Stock Restoration & Audit Log
CREATE OR REPLACE FUNCTION public.cancel_sale_atomic(
  p_business_id UUID,
  p_sale_id UUID,
  p_reason TEXT,
  p_refund_amount NUMERIC DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_sale public.sales%ROWTYPE;
  v_item RECORD;
  v_product public.products%ROWTYPE;
BEGIN
  IF NOT public.has_business_role(p_business_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Only Owner or Admin can cancel finalized invoices';
  END IF;

  SELECT * INTO v_sale FROM public.sales
  WHERE id = p_sale_id AND business_id = p_business_id FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found';
  END IF;

  IF v_sale.status <> 'finalized' THEN
    RAISE EXCEPTION 'Only finalized sales can be cancelled';
  END IF;

  FOR v_item IN SELECT * FROM public.sale_items WHERE sale_id = p_sale_id AND item_type = 'product' AND product_id IS NOT NULL
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id = v_item.product_id FOR UPDATE;
    IF FOUND THEN
      UPDATE public.products SET current_stock = current_stock + v_item.quantity WHERE id = v_product.id;
      INSERT INTO public.stock_movements (
        business_id, product_id, movement_type, quantity_change,
        previous_stock, new_stock, unit_cost, reference_type, reference_id, note, created_by
      ) VALUES (
        p_business_id, v_product.id, 'sale_cancel', v_item.quantity,
        v_product.current_stock, v_product.current_stock + v_item.quantity, v_product.purchase_price,
        'sale', p_sale_id, 'Restored on cancel of ' || v_sale.invoice_number, v_user_id
      );
    END IF;
  END LOOP;

  UPDATE public.sales
  SET status = CASE WHEN p_refund_amount > 0 THEN 'refunded' ELSE 'cancelled' END,
      refunded_amount = p_refund_amount,
      cancelled_at = NOW(),
      cancel_reason = COALESCE(p_reason, 'Cancelled by admin')
  WHERE id = p_sale_id;

  UPDATE public.invoices
  SET status = CASE WHEN p_refund_amount > 0 THEN 'refunded' ELSE 'cancelled' END,
      cancelled_at = NOW()
  WHERE sale_id = p_sale_id;

  IF v_sale.customer_id IS NOT NULL AND v_sale.balance_due > 0 THEN
    UPDATE public.customers
    SET current_balance = GREATEST(current_balance - v_sale.balance_due, 0)
    WHERE id = v_sale.customer_id;
  END IF;

  INSERT INTO public.audit_logs (business_id, user_id, entity_type, entity_id, action, new_data)
  VALUES (p_business_id, v_user_id, 'sale', p_sale_id, 'cancel', jsonb_build_object('reason', p_reason, 'refund_amount', p_refund_amount));

  RETURN jsonb_build_object('sale_id', p_sale_id, 'status', 'cancelled');
END;
$$;

