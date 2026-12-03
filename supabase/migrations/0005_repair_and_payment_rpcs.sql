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
