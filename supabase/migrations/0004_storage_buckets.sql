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
