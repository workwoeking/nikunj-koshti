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
