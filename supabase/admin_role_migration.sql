-- AGROBIOSTORE - MIGRASI ROLE ADMIN (RBAC + RLS)
-- Jalankan opsional di Supabase Dashboard > SQL Editor setelah schema.sql & demo_products.sql.
-- Keamanan: role admin disimpan di raw_app_meta_data (app_metadata), sehingga tidak dapat
-- dipalsukan oleh user biasa dari sisi aplikasi mobile.

-- 1. Helper function untuk memeriksa apakah pengguna aktif adalah admin.
create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- 2. Kebijakan RLS tambahan bagi admin pada tabel orders.
drop policy if exists "Admins can read all orders" on public.orders;
create policy "Admins can read all orders"
  on public.orders for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update all orders" on public.orders;
create policy "Admins can update all orders"
  on public.orders for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete all orders" on public.orders;
create policy "Admins can delete all orders"
  on public.orders for delete to authenticated
  using (public.is_admin());

-- 3. Kebijakan RLS tambahan bagi admin pada tabel missions.
drop policy if exists "Admins can read all missions" on public.missions;
create policy "Admins can read all missions"
  on public.missions for select to authenticated
  using (public.is_admin());

-- 4. Kebijakan RLS agar admin dapat mengelola demo_products (jika tabel sudah dibuat).
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'demo_products'
  ) then
    execute 'drop policy if exists "Admins can insert demo_products" on public.demo_products';
    execute 'create policy "Admins can insert demo_products" on public.demo_products for insert to authenticated with check (public.is_admin())';
    execute 'drop policy if exists "Admins can update demo_products" on public.demo_products';
    execute 'create policy "Admins can update demo_products" on public.demo_products for update to authenticated using (public.is_admin()) with check (public.is_admin())';
    execute 'drop policy if exists "Admins can delete demo_products" on public.demo_products';
    execute 'create policy "Admins can delete demo_products" on public.demo_products for delete to authenticated using (public.is_admin())';
    execute 'grant insert, update, delete on public.demo_products to authenticated';
  end if;
end $$;

-- 5. Promosikan akun tertentu menjadi admin (ganti email sesuai akun Anda):
-- update auth.users
-- set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role": "admin"}'::jsonb
-- where email = 'admin@contoh.com';
