-- ============================================================================
-- Sistema Integral de Gestión de Restaurantes — Schema inicial
-- Ejecutar en Supabase SQL Editor como postgres.
-- No inserta datos de prueba: solo crea la estructura, roles del sistema y
-- funciones necesarias para operaciones críticas.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. ENUMERACIONES
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('administrador', 'cajero', 'cocinero', 'mesero');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_mode as enum ('mesa', 'recojo', 'delivery');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum (
    'pendiente', 'confirmado', 'en_preparacion', 'listo',
    'en_camino', 'entregado', 'cancelado'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.kitchen_status as enum ('pendiente', 'preparando', 'listo');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method as enum ('efectivo', 'tarjeta', 'transferencia');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pendiente', 'pagado', 'reembolsado');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.table_status as enum ('disponible', 'ocupada', 'reservada', 'limpieza');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.ticket_status as enum ('esperando', 'llamado', 'atendido', 'cancelado');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 2. TABLAS
-- ---------------------------------------------------------------------------
create table if not exists public.roles (
  id          uuid primary key default gen_random_uuid(),
  name        public.user_role not null unique,
  description text,
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  role        public.user_role not null default 'mesero',
  avatar_url  text,
  phone       text,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  sort_order  integer not null default 0,
  active      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.products (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid references public.categories(id) on delete set null,
  name         text not null,
  description  text,
  price        numeric(10,2) not null check (price >= 0),
  image_url    text,
  available    boolean not null default true,
  prep_minutes integer not null default 0 check (prep_minutes >= 0),
  is_combo     boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.addons (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  price       numeric(10,2) not null default 0 check (price >= 0),
  available   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.product_addons (
  product_id uuid not null references public.products(id) on delete cascade,
  addon_id   uuid not null references public.addons(id) on delete cascade,
  primary key (product_id, addon_id)
);

create table if not exists public.tables (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique,
  seats      integer not null check (seats > 0),
  location   text,
  status     public.table_status not null default 'disponible',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  customer_name   text,
  customer_phone  text,
  mode            public.order_mode not null,
  table_id        uuid references public.tables(id) on delete set null,
  status          public.order_status not null default 'pendiente',
  kitchen_status  public.kitchen_status not null default 'pendiente',
  priority        smallint not null default 0,
  discount        numeric(10,2) not null default 0 check (discount >= 0),
  subtotal        numeric(10,2) not null default 0 check (subtotal >= 0),
  total           numeric(10,2) not null default 0 check (total >= 0),
  payment_status  public.payment_status not null default 'pendiente',
  observations    text,
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  delivered_at    timestamptz,
  constraint orders_table_required_check check (mode <> 'mesa' or table_id is not null)
);

create table if not exists public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders(id) on delete cascade,
  product_id   uuid not null references public.products(id) on delete restrict,
  quantity     integer not null check (quantity > 0),
  unit_price   numeric(10,2) not null check (unit_price >= 0),
  discount     numeric(10,2) not null default 0 check (discount >= 0),
  observations text,
  created_at   timestamptz not null default now()
);

create table if not exists public.order_item_addons (
  id            uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  addon_id      uuid references public.addons(id) on delete set null,
  name          text not null,
  price         numeric(10,2) not null default 0,
  quantity      integer not null default 1 check (quantity > 0),
  created_at    timestamptz not null default now()
);

create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  amount      numeric(10,2) not null check (amount > 0),
  method      public.payment_method not null,
  reference   text,
  created_by  uuid references public.profiles(id) on delete set null,
  paid_at     timestamptz not null default now(),
  created_at  timestamptz not null default now()
);

create table if not exists public.queue_counters (
  ticket_date date primary key default current_date,
  last_number integer not null default 0 check (last_number >= 0)
);

create table if not exists public.order_counters (
  code_date   date primary key default current_date,
  last_number integer not null default 0 check (last_number >= 0)
);

create table if not exists public.queue_tickets (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null unique references public.orders(id) on delete cascade,
  ticket_number    integer not null check (ticket_number > 0),
  ticket_date      date not null default current_date,
  code             text not null unique,
  status           public.ticket_status not null default 'esperando',
  estimated_minutes integer not null default 0 check (estimated_minutes >= 0),
  called_at        timestamptz,
  called_by        uuid references public.profiles(id) on delete set null,
  attended_at      timestamptz,
  cancelled_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint queue_tickets_number_unique unique (ticket_date, ticket_number)
);

create table if not exists public.conversations (
  id          uuid primary key default gen_random_uuid(),
  title       text,
  is_group    boolean not null default false,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  last_read_at    timestamptz not null default now(),
  joined_at       timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid not null references public.profiles(id) on delete cascade,
  body            text not null check (char_length(btrim(body)) > 0),
  created_at      timestamptz not null default now()
);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text,
  type       text not null default 'info',
  data       jsonb not null default '{}'::jsonb,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. ÍNDICES
-- ---------------------------------------------------------------------------
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_available on public.products(available) where available;
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_mode on public.orders(mode);
create index if not exists idx_orders_table on public.orders(table_id);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_payments_order on public.payments(order_id);
create index if not exists idx_payments_paid_at on public.payments(paid_at desc);
create index if not exists idx_queue_tickets_status on public.queue_tickets(status, ticket_number);
create index if not exists idx_queue_tickets_created on public.queue_tickets(created_at desc);
create index if not exists idx_messages_conversation on public.messages(conversation_id, created_at desc);
create index if not exists idx_conversation_members_user on public.conversation_members(user_id);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, read) where read = false;

-- ---------------------------------------------------------------------------
-- 4. FUNCIONES AUXILIARES DE SEGURIDAD
-- Se definen después de las tablas porque PostgreSQL valida el cuerpo de las
-- funciones LANGUAGE sql en el momento de crearlas.
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'administrador' and p.active
  );
$$;

create or replace function public.has_any_role(p_roles public.user_role[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = any(p_roles)
      and p.active
  );
$$;

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = p_conversation_id and cm.user_id = auth.uid()
  );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. TRIGGERS DE updated_at Y PERFIL AUTOMÁTICO
-- ---------------------------------------------------------------------------
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists trg_categories_updated on public.categories;
create trigger trg_categories_updated before update on public.categories
for each row execute function public.touch_updated_at();

drop trigger if exists trg_products_updated on public.products;
create trigger trg_products_updated before update on public.products
for each row execute function public.touch_updated_at();

drop trigger if exists trg_addons_updated on public.addons;
create trigger trg_addons_updated before update on public.addons
for each row execute function public.touch_updated_at();

drop trigger if exists trg_tables_updated on public.tables;
create trigger trg_tables_updated before update on public.tables
for each row execute function public.touch_updated_at();

drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders
for each row execute function public.touch_updated_at();

drop trigger if exists trg_queue_tickets_updated on public.queue_tickets;
create trigger trg_queue_tickets_updated before update on public.queue_tickets
for each row execute function public.touch_updated_at();

drop trigger if exists trg_conversations_updated on public.conversations;
create trigger trg_conversations_updated before update on public.conversations
for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, role, avatar_url)
  values (
    new.id,
    nullif(btrim(coalesce(new.raw_user_meta_data->>'full_name', '')), ''),
    'mesero',
    nullif(coalesce(new.raw_user_meta_data->>'avatar_url', ''), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Un usuario no puede cambiar su propio rol; solo un administrador puede hacerlo.
create or replace function public.prevent_role_self_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- auth.uid() nulo = ejecución desde SQL Editor / service_role (bootstrap).
  if auth.uid() is not null and new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar roles';
  end if;
  if auth.uid() is not null and new.active is distinct from old.active and not public.is_admin() then
    raise exception 'Solo un administrador puede activar o desactivar usuarios';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_role_guard on public.profiles;
create trigger trg_profiles_role_guard before update on public.profiles
for each row execute function public.prevent_role_self_change();

-- ---------------------------------------------------------------------------
-- 6. FUNCIONES RPC: TURNOS Y PEDIDOS (TRANSACCIONALES)
-- ---------------------------------------------------------------------------
create or replace function public.issue_queue_ticket(p_order_id uuid)
returns public.queue_tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ticket public.queue_tickets%rowtype;
  v_num    integer;
begin
  if auth.uid() is null then
    raise exception 'Se requiere autenticación';
  end if;

  -- Bloqueo por día antes de cualquier lectura: evita turnos duplicados
  -- para el mismo pedido y garantiza números correlativos.
  perform pg_advisory_xact_lock(hashtext('queue_ticket_' || current_date::text));

  select * into v_ticket from public.queue_tickets where order_id = p_order_id;
  if found then
    return v_ticket;
  end if;

  if not exists (select 1 from public.orders where id = p_order_id) then
    raise exception 'El pedido no existe';
  end if;

  insert into public.queue_counters (ticket_date, last_number)
  values (current_date, 1)
  on conflict (ticket_date)
  do update set last_number = public.queue_counters.last_number + 1
  returning last_number into v_num;

  insert into public.queue_tickets (
    order_id, ticket_number, ticket_date, code, estimated_minutes
  )
  values (
    p_order_id,
    v_num,
    current_date,
    'A-' || lpad(v_num::text, 3, '0'),
    coalesce((
      select max(p.prep_minutes) * 2
      from public.order_items oi
      join public.products p on p.id = oi.product_id
      where oi.order_id = p_order_id
    ), 5)
  )
  returning * into v_ticket;

  return v_ticket;
end;
$$;

create or replace function public.call_next_ticket()
returns public.queue_tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ticket public.queue_tickets%rowtype;
begin
  if not public.has_any_role(array['administrador','cajero','mesero']::public.user_role[]) then
    raise exception 'Sin permisos para llamar turnos';
  end if;

  -- SKIP LOCKED evita que dos trabajadores llamen el mismo turno.
  select * into v_ticket
  from public.queue_tickets
  where status = 'esperando'
    and created_at > now() - interval '12 hours'
  order by ticket_number, created_at
  for update skip locked
  limit 1;

  if not found then
    return null;
  end if;

  update public.queue_tickets
  set status = 'llamado',
      called_at = now(),
      called_by = auth.uid()
  where id = v_ticket.id
  returning * into v_ticket;

  return v_ticket;
end;
$$;

create or replace function public.complete_ticket(
  p_ticket_id uuid,
  p_status public.ticket_status
)
returns public.queue_tickets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ticket public.queue_tickets%rowtype;
begin
  if not public.has_any_role(array['administrador','cajero','mesero']::public.user_role[]) then
    raise exception 'Sin permisos para gestionar turnos';
  end if;

  if p_status not in ('atendido', 'cancelado') then
    raise exception 'Estado de turno no válido';
  end if;

  select * into v_ticket
  from public.queue_tickets
  where id = p_ticket_id
  for update;

  if not found then
    raise exception 'El turno no existe';
  end if;

  if v_ticket.status in ('atendido', 'cancelado') then
    raise exception 'El turno ya fue finalizado';
  end if;

  update public.queue_tickets
  set status = p_status,
      attended_at = case when p_status = 'atendido' then now() else attended_at end,
      cancelled_at = case when p_status = 'cancelado' then now() else cancelled_at end
  where id = p_ticket_id
  returning * into v_ticket;

  return v_ticket;
end;
$$;

create or replace function public.create_order_with_items(
  p_customer_name  text,
  p_customer_phone text,
  p_mode           public.order_mode,
  p_table_id       uuid,
  p_observations   text,
  p_discount       numeric,
  p_items          jsonb,
  p_create_ticket  boolean default true
)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order       public.orders%rowtype;
  v_item        jsonb;
  v_addon       jsonb;
  v_product     public.products%rowtype;
  v_addon_row   public.addons%rowtype;
  v_subtotal    numeric(10,2) := 0;
  v_line_total  numeric(10,2);
  v_discount    numeric(10,2) := coalesce(p_discount, 0);
  v_num         integer;
  v_item_id     uuid;
  v_addon_qty   integer;
begin
  if not public.has_any_role(array['administrador','cajero','mesero']::public.user_role[]) then
    raise exception 'Sin permisos para crear pedidos';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido debe tener al menos un producto';
  end if;

  if p_mode = 'mesa' and p_table_id is null then
    raise exception 'Los pedidos en mesa requieren una mesa';
  end if;

  if v_discount < 0 then
    raise exception 'El descuento no puede ser negativo';
  end if;

  -- Cálculo de subtotal validando productos y complementos antes de insertar.
  for v_item in select value from jsonb_array_elements(p_items)
  loop
    if nullif(v_item->>'product_id', '') is null then
      raise exception 'Producto inválido en el pedido';
    end if;

    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid;

    if not found then
      raise exception 'Uno de los productos no existe';
    end if;

    if not v_product.available then
      raise exception 'El producto % no está disponible', v_product.name;
    end if;

    if coalesce((v_item->>'quantity')::integer, 0) <= 0 then
      raise exception 'La cantidad debe ser mayor a cero';
    end if;

    v_line_total := (v_product.price - coalesce((v_item->>'discount')::numeric, 0))
                    * (v_item->>'quantity')::integer;

    for v_addon in select value from jsonb_array_elements(coalesce(v_item->'addons', '[]'::jsonb))
    loop
      if nullif(coalesce(v_addon->>'addon_id', v_addon->>'id'), '') is not null then
        select * into v_addon_row
        from public.addons
        where id = coalesce(v_addon->>'addon_id', v_addon->>'id')::uuid;

        if not found or not v_addon_row.available then
          raise exception 'Uno de los complementos no está disponible';
        end if;

        v_addon_qty := coalesce((v_addon->>'quantity')::integer, 1);
        v_line_total := v_line_total + (v_addon_row.price * v_addon_qty);
      end if;
    end loop;

    v_subtotal := v_subtotal + v_line_total;
  end loop;

  if v_discount > v_subtotal then
    raise exception 'El descuento no puede superar el subtotal';
  end if;

  perform pg_advisory_xact_lock(hashtext('order_code_' || current_date::text));

  insert into public.order_counters (code_date, last_number)
  values (current_date, 1)
  on conflict (code_date)
  do update set last_number = public.order_counters.last_number + 1
  returning last_number into v_num;

  insert into public.orders (
    code, customer_name, customer_phone, mode, table_id, observations,
    discount, subtotal, total, created_by, priority
  )
  values (
    'PED-' || to_char(current_date, 'YYYYMMDD') || '-' || lpad(v_num::text, 4, '0'),
    nullif(btrim(coalesce(p_customer_name, '')), ''),
    nullif(btrim(coalesce(p_customer_phone, '')), ''),
    p_mode,
    p_table_id,
    nullif(btrim(coalesce(p_observations, '')), ''),
    v_discount,
    v_subtotal,
    v_subtotal - v_discount,
    auth.uid(),
    case when p_mode = 'delivery' then 1 else 0 end
  )
  returning * into v_order;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    select * into v_product
    from public.products
    where id = (v_item->>'product_id')::uuid;

    insert into public.order_items (
      order_id, product_id, quantity, unit_price, discount, observations
    )
    values (
      v_order.id,
      v_product.id,
      (v_item->>'quantity')::integer,
      v_product.price,
      coalesce((v_item->>'discount')::numeric, 0),
      nullif(btrim(coalesce(v_item->>'observations', '')), '')
    )
    returning id into v_item_id;

    for v_addon in select value from jsonb_array_elements(coalesce(v_item->'addons', '[]'::jsonb))
    loop
      if nullif(coalesce(v_addon->>'addon_id', v_addon->>'id'), '') is not null then
        select * into v_addon_row
        from public.addons
        where id = coalesce(v_addon->>'addon_id', v_addon->>'id')::uuid;

        insert into public.order_item_addons (
          order_item_id, addon_id, name, price, quantity
        )
        values (
          v_item_id,
          v_addon_row.id,
          v_addon_row.name,
          v_addon_row.price,
          coalesce((v_addon->>'quantity')::integer, 1)
        );
      end if;
    end loop;
  end loop;

  if p_create_ticket then
    perform public.issue_queue_ticket(v_order.id);
  end if;

  if p_mode = 'mesa' then
    update public.tables set status = 'ocupada' where id = p_table_id;
  end if;

  return v_order;
end;
$$;

create or replace function public.update_order_status(
  p_order_id uuid,
  p_status   public.order_status
)
returns public.orders
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;

  if public.has_any_role(array['cocinero']::public.user_role[])
     and not public.has_any_role(array['administrador','cajero']::public.user_role[])
     and p_status not in ('confirmado', 'en_preparacion', 'listo') then
    raise exception 'Cocina solo puede actualizar estados de preparación';
  end if;

  if not public.has_any_role(array['administrador','cajero','cocinero','mesero']::public.user_role[]) then
    raise exception 'Sin permisos para actualizar pedidos';
  end if;

  update public.orders
  set status = p_status,
      kitchen_status = case p_status
        when 'pendiente'     then 'pendiente'::public.kitchen_status
        when 'confirmado'    then 'pendiente'::public.kitchen_status
        when 'en_preparacion' then 'preparando'::public.kitchen_status
        when 'listo'         then 'listo'::public.kitchen_status
        else kitchen_status
      end,
      delivered_at = case when p_status = 'entregado' then now() else delivered_at end
  where id = p_order_id
  returning * into v_order;

  if p_status in ('entregado', 'cancelado') then
    update public.queue_tickets
    set status = case when p_status = 'entregado' then 'atendido'::public.ticket_status
                      else 'cancelado'::public.ticket_status end,
        attended_at = case when p_status = 'entregado' then now() else attended_at end,
        cancelled_at = case when p_status = 'cancelado' then now() else cancelled_at end
    where order_id = p_order_id
      and status in ('esperando', 'llamado');
  end if;

  if p_status = 'entregado' and v_order.table_id is not null then
    update public.tables set status = 'limpieza' where id = v_order.table_id;
  end if;

  return v_order;
end;
$$;

create or replace function public.register_payment(
  p_order_id  uuid,
  p_method    public.payment_method,
  p_amount    numeric,
  p_reference text default null
)
returns public.payments
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order   public.orders%rowtype;
  v_paid    numeric(10,2);
  v_payment public.payments%rowtype;
begin
  if not public.has_any_role(array['administrador','cajero']::public.user_role[]) then
    raise exception 'Sin permisos para registrar pagos';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'El monto debe ser mayor a cero';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'El pedido no existe';
  end if;

  if v_order.status = 'cancelado' then
    raise exception 'No se puede cobrar un pedido cancelado';
  end if;

  select coalesce(sum(amount), 0) into v_paid
  from public.payments
  where order_id = p_order_id;

  if v_paid + p_amount > v_order.total + 0.01 then
    raise exception 'El monto supera el total pendiente del pedido';
  end if;

  insert into public.payments (order_id, amount, method, reference, created_by)
  values (p_order_id, p_amount, p_method, nullif(btrim(coalesce(p_reference, '')), ''), auth.uid())
  returning * into v_payment;

  update public.orders
  set payment_status = case
        when v_paid + p_amount >= v_order.total - 0.01 then 'pagado'::public.payment_status
        else 'pendiente'::public.payment_status
      end
  where id = p_order_id;

  return v_payment;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. FUNCIONES RPC: MENSAJERÍA Y REPORTES
-- ---------------------------------------------------------------------------
create or replace function public.create_conversation(
  p_title       text,
  p_member_ids  uuid[]
)
returns public.conversations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_conversation public.conversations%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Se requiere autenticación';
  end if;

  if p_member_ids is null or array_length(p_member_ids, 1) is null then
    raise exception 'Debe seleccionar al menos un participante';
  end if;

  insert into public.conversations (title, is_group, created_by)
  values (
    nullif(btrim(coalesce(p_title, '')), ''),
    array_length(p_member_ids, 1) > 1,
    auth.uid()
  )
  returning * into v_conversation;

  insert into public.conversation_members (conversation_id, user_id)
  select v_conversation.id, distinct_id
  from (
    select distinct unnest(array_append(p_member_ids, auth.uid())) as distinct_id
  ) m
  where exists (select 1 from public.profiles p where p.id = m.distinct_id and p.active);

  return v_conversation;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = auth.uid();
end;
$$;

create or replace function public.get_top_products(
  p_from  timestamptz default now() - interval '30 days',
  p_to    timestamptz default now(),
  p_limit integer default 10
)
returns table (
  product_id uuid,
  name       text,
  quantity   bigint,
  revenue    numeric
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.has_any_role(array['administrador','cajero','cocinero','mesero']::public.user_role[]) then
    raise exception 'Sin permisos para ver reportes';
  end if;

  return query
    select p.id,
           p.name,
           sum(oi.quantity)::bigint as quantity,
           coalesce(sum((oi.unit_price - oi.discount) * oi.quantity), 0) as revenue
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.products p on p.id = oi.product_id
    where o.created_at between p_from and p_to
      and o.status <> 'cancelado'
    group by p.id, p.name
    order by quantity desc, revenue desc
    limit least(coalesce(p_limit, 10), 50);
end;
$$;

create or replace function public.get_dashboard_stats(
  p_from timestamptz default now() - interval '30 days',
  p_to   timestamptz default now()
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not public.has_any_role(array['administrador','cajero','cocinero','mesero']::public.user_role[]) then
    raise exception 'Sin permisos para ver reportes';
  end if;

  with daily as (
    select d.day::date as day,
           coalesce(sum(o.total), 0) as total
    from generate_series(p_from::date, p_to::date, interval '1 day') d(day)
    left join public.orders o
      on o.created_at::date = d.day::date
     and o.status <> 'cancelado'
    group by d.day
    order by d.day
  ),
  top as (
    select * from public.get_top_products(p_from, p_to, 5)
  )
  select jsonb_build_object(
    'sales_today', coalesce((
      select sum(total) from public.orders
      where created_at >= current_date and status <> 'cancelado'
    ), 0),
    'sales_week', coalesce((
      select sum(total) from public.orders
      where created_at >= date_trunc('week', now()) and status <> 'cancelado'
    ), 0),
    'sales_month', coalesce((
      select sum(total) from public.orders
      where created_at >= date_trunc('month', now()) and status <> 'cancelado'
    ), 0),
    'orders_today', (
      select count(*) from public.orders where created_at >= current_date
    ),
    'pending_orders', (
      select count(*) from public.orders where status = 'pendiente'
    ),
    'preparing_orders', (
      select count(*) from public.orders where status = 'en_preparacion'
    ),
    'delivered_orders', (
      select count(*) from public.orders where status = 'entregado'
    ),
    'occupied_tables', (
      select count(*) from public.tables where status = 'ocupada'
    ),
    'available_tables', (
      select count(*) from public.tables where status = 'disponible'
    ),
    'daily_sales', coalesce((
      select jsonb_agg(jsonb_build_object('date', day, 'total', total)) from daily
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_id', product_id,
        'name', name,
        'quantity', quantity,
        'revenue', revenue
      )) from top
    ), '[]'::jsonb),
    'recent_activity', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id,
        'code', code,
        'status', status,
        'mode', mode,
        'total', total,
        'created_at', created_at
      ) order by created_at desc)
      from (
        select id, code, status, mode, total, created_at
        from public.orders
        order by created_at desc
        limit 8
      ) r
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.get_sales_report(
  p_from date,
  p_to   date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not public.has_any_role(array['administrador','cajero']::public.user_role[]) then
    raise exception 'Sin permisos para ver reportes';
  end if;

  with daily as (
    select d.day::date as day,
           coalesce(sum(o.total), 0) as total,
           count(o.id) as orders
    from generate_series(p_from, p_to, interval '1 day') d(day)
    left join public.orders o
      on o.created_at::date = d.day::date
     and o.status <> 'cancelado'
    group by d.day
    order by d.day
  ),
  methods as (
    select p.method, sum(p.amount) as total, count(*) as transactions
    from public.payments p
    where p.paid_at::date between p_from and p_to
    group by p.method
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'total_sales', coalesce((select sum(total) from daily), 0),
    'total_orders', coalesce((select sum(orders) from daily), 0),
    'daily', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', day, 'total', total, 'orders', orders
      )) from daily
    ), '[]'::jsonb),
    'payment_methods', coalesce((
      select jsonb_agg(jsonb_build_object(
        'method', method, 'total', total, 'transactions', transactions
      )) from methods
    ), '[]'::jsonb),
    'top_products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_id', product_id,
        'name', name,
        'quantity', quantity,
        'revenue', revenue
      ))
      from public.get_top_products(p_from::timestamptz, (p_to + 1)::timestamptz, 20)
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

-- Rol de administrador: solo ejecutable desde SQL Editor / service_role.
create or replace function public.promote_to_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.profiles
  set role = 'administrador'
  where id in (select id from auth.users where lower(email) = lower(btrim(p_email)));

  if not found then
    raise exception 'No existe un usuario con ese correo. Regístrate primero en la app.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. NOTIFICACIONES AUTOMÁTICAS
-- ---------------------------------------------------------------------------
create or replace function public.notify_new_order()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.notifications (user_id, title, body, type, data)
  select p.id,
         'Nuevo pedido ' || new.code,
         case when new.customer_name is not null
              then new.customer_name else 'Pedido registrado' end,
         'order',
         jsonb_build_object('order_id', new.id, 'code', new.code)
  from public.profiles p
  where p.active
    and p.role in ('administrador', 'cajero', 'cocinero');
  return new;
end;
$$;

drop trigger if exists trg_notify_new_order on public.orders;
create trigger trg_notify_new_order after insert on public.orders
for each row execute function public.notify_new_order();

create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_sender text;
begin
  select coalesce(full_name, 'Compañero') into v_sender
  from public.profiles where id = new.sender_id;

  insert into public.notifications (user_id, title, body, type, data)
  select cm.user_id,
         'Mensaje de ' || v_sender,
         left(new.body, 120),
         'message',
         jsonb_build_object(
           'conversation_id', new.conversation_id,
           'message_id', new.id
         )
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id
    and cm.user_id <> new.sender_id;

  update public.conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists trg_notify_new_message on public.messages;
create trigger trg_notify_new_message after insert on public.messages
for each row execute function public.notify_new_message();

create or replace function public.notify_ticket_called()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'llamado' and old.status is distinct from new.status then
    insert into public.notifications (user_id, title, body, type, data)
    select p.id,
           'Turno ' || new.code || ' llamado',
           'Pasa el siguiente turno a la barra / cocina',
           'ticket',
           jsonb_build_object('ticket_id', new.id, 'code', new.code)
    from public.profiles p
    where p.active and p.role in ('administrador', 'cajero', 'mesero');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_notify_ticket_called on public.queue_tickets;
create trigger trg_notify_ticket_called after update on public.queue_tickets
for each row execute function public.notify_ticket_called();

-- ---------------------------------------------------------------------------
-- 9. TABLA PÚBLICA DE COLA (sin exponer datos de clientes)
-- Es una proyección real, no una vista: así puede suscribirse a Realtime
-- incluso desde el cliente anónimo de la pantalla pública.
-- ---------------------------------------------------------------------------
-- Re-ejecución segura: en migraciones anteriores este objeto pudo ser vista o tabla.
do $$
declare
  v_kind "char";
begin
  select c.relkind into v_kind
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relname = 'public_queue_board';

  if v_kind = 'v' then
    execute 'drop view public.public_queue_board';
  elsif v_kind is not null then
    execute 'drop table public.public_queue_board';
  end if;
end $$;

create table if not exists public.public_queue_board (
  code              text primary key,
  ticket_number     integer not null,
  status            public.ticket_status not null,
  created_at        timestamptz not null,
  called_at         timestamptz,
  estimated_minutes integer not null default 0
);

create or replace function public.sync_public_queue_board()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.public_queue_board where code = old.code;
    return old;
  end if;

  if new.status in ('atendido', 'cancelado') then
    delete from public.public_queue_board where code = new.code;
    return new;
  end if;

  insert into public.public_queue_board (
    code, ticket_number, status, created_at, called_at, estimated_minutes
  )
  values (
    new.code, new.ticket_number, new.status, new.created_at,
    new.called_at, new.estimated_minutes
  )
  on conflict (code) do update set
    status = excluded.status,
    called_at = excluded.called_at,
    estimated_minutes = excluded.estimated_minutes;

  return new;
end;
$$;

drop trigger if exists trg_sync_public_queue_board on public.queue_tickets;
create trigger trg_sync_public_queue_board
after insert or update or delete on public.queue_tickets
for each row execute function public.sync_public_queue_board();

-- Backfill de turnos vigentes al ejecutar la migración.
insert into public.public_queue_board (
  code, ticket_number, status, created_at, called_at, estimated_minutes
)
select qt.code, qt.ticket_number, qt.status, qt.created_at,
       qt.called_at, qt.estimated_minutes
from public.queue_tickets qt
where qt.status in ('esperando', 'llamado')
on conflict (code) do nothing;

alter table public.public_queue_board enable row level security;

drop policy if exists public_queue_board_select on public.public_queue_board;
create policy public_queue_board_select on public.public_queue_board
for select to anon, authenticated using (true);

grant select on public.public_queue_board to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 10. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.addons enable row level security;
alter table public.product_addons enable row level security;
alter table public.tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_item_addons enable row level security;
alter table public.payments enable row level security;
alter table public.queue_tickets enable row level security;
-- Sin policies: solo las RPC SECURITY DEFINER pueden escribirlos.
alter table public.queue_counters enable row level security;
alter table public.order_counters enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;

-- roles
drop policy if exists roles_select on public.roles;
create policy roles_select on public.roles for select to authenticated using (true);
drop policy if exists roles_admin_all on public.roles;
create policy roles_admin_all on public.roles for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- catálogo
drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories for select to authenticated using (true);
drop policy if exists categories_admin_all on public.categories;
create policy categories_admin_all on public.categories for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_select on public.products;
create policy products_select on public.products for select to authenticated using (true);
drop policy if exists products_admin_all on public.products;
create policy products_admin_all on public.products for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists addons_select on public.addons;
create policy addons_select on public.addons for select to authenticated using (true);
drop policy if exists addons_admin_all on public.addons;
create policy addons_admin_all on public.addons for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists product_addons_select on public.product_addons;
create policy product_addons_select on public.product_addons for select to authenticated using (true);
drop policy if exists product_addons_admin_all on public.product_addons;
create policy product_addons_admin_all on public.product_addons for all to authenticated
using (public.is_admin()) with check (public.is_admin());

-- mesas
drop policy if exists tables_select on public.tables;
create policy tables_select on public.tables for select to authenticated using (true);
drop policy if exists tables_insert_admin on public.tables;
create policy tables_insert_admin on public.tables for insert to authenticated
with check (public.is_admin());
drop policy if exists tables_update_staff on public.tables;
create policy tables_update_staff on public.tables for update to authenticated
using (public.has_any_role(array['administrador','mesero']::public.user_role[]))
with check (public.has_any_role(array['administrador','mesero']::public.user_role[]));
drop policy if exists tables_delete_admin on public.tables;
create policy tables_delete_admin on public.tables for delete to authenticated
using (public.is_admin());

-- pedidos (escritura solo mediante RPC)
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select to authenticated
using (public.has_any_role(array['administrador','cajero','cocinero','mesero']::public.user_role[]));
drop policy if exists orders_delete_admin on public.orders;
create policy orders_delete_admin on public.orders for delete to authenticated
using (public.is_admin());

drop policy if exists order_items_select on public.order_items;
create policy order_items_select on public.order_items for select to authenticated
using (public.has_any_role(array['administrador','cajero','cocinero','mesero']::public.user_role[]));
drop policy if exists order_item_addons_select on public.order_item_addons;
create policy order_item_addons_select on public.order_item_addons for select to authenticated
using (public.has_any_role(array['administrador','cajero','cocinero','mesero']::public.user_role[]));
drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments for select to authenticated
using (public.has_any_role(array['administrador','cajero']::public.user_role[]));
drop policy if exists queue_tickets_select on public.queue_tickets;
create policy queue_tickets_select on public.queue_tickets for select to authenticated using (true);

-- mensajería
drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations for select to authenticated
using (public.is_admin() or public.is_conversation_member(public.conversations.id));

drop policy if exists conversation_members_select on public.conversation_members;
create policy conversation_members_select on public.conversation_members for select to authenticated
using (
  user_id = auth.uid()
  or public.is_admin()
  or public.is_conversation_member(conversation_id)
);

drop policy if exists conversation_members_update_self on public.conversation_members;
create policy conversation_members_update_self on public.conversation_members for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = public.messages.conversation_id and cm.user_id = auth.uid()
  )
);

drop policy if exists messages_insert_member on public.messages;
create policy messages_insert_member on public.messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = public.messages.conversation_id and cm.user_id = auth.uid()
  )
);

-- notificaciones
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
using (user_id = auth.uid());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications for delete to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 11. STORAGE: imágenes de productos
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images', 'product-images', true, 5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists product_images_public_read on storage.objects;
create policy product_images_public_read on storage.objects for select
using (bucket_id = 'product-images');

drop policy if exists product_images_staff_insert on storage.objects;
create policy product_images_staff_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and public.has_any_role(array['administrador','cajero']::public.user_role[])
);

drop policy if exists product_images_staff_update on storage.objects;
create policy product_images_staff_update on storage.objects for update to authenticated
using (
  bucket_id = 'product-images'
  and public.has_any_role(array['administrador','cajero']::public.user_role[])
)
with check (
  bucket_id = 'product-images'
  and public.has_any_role(array['administrador','cajero']::public.user_role[])
);

drop policy if exists product_images_staff_delete on storage.objects;
create policy product_images_staff_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and public.has_any_role(array['administrador','cajero']::public.user_role[])
);

-- ---------------------------------------------------------------------------
-- 12. REALTIME
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  for t in
    select unnest(array[
      'profiles', 'tables', 'orders', 'order_items', 'payments',
      'queue_tickets', 'public_queue_board', 'conversations',
      'conversation_members', 'messages', 'notifications'
    ])
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 13. PERMISOS DE EJECUCIÓN
-- ---------------------------------------------------------------------------
-- CREATE FUNCTION concede EXECUTE a PUBLIC por defecto; anon es miembro de PUBLIC.
-- Revocamos todo y volvemos a conceder solo a authenticated (o service_role).
revoke all on function public.promote_to_admin(text) from public;
grant execute on function public.promote_to_admin(text) to service_role;

revoke all on function public.issue_queue_ticket(uuid) from public;
revoke all on function public.call_next_ticket() from public;
revoke all on function public.complete_ticket(uuid, public.ticket_status) from public;
revoke all on function public.create_order_with_items(text, text, public.order_mode, uuid, text, numeric, jsonb, boolean) from public;
revoke all on function public.update_order_status(uuid, public.order_status) from public;
revoke all on function public.register_payment(uuid, public.payment_method, numeric, text) from public;
revoke all on function public.create_conversation(text, uuid[]) from public;
revoke all on function public.mark_conversation_read(uuid) from public;
revoke all on function public.get_top_products(timestamptz, timestamptz, integer) from public;
revoke all on function public.get_dashboard_stats(timestamptz, timestamptz) from public;
revoke all on function public.get_sales_report(date, date) from public;

-- Las auxiliares siguen siendo necesarias dentro de las policies RLS, pero no
-- deben poder invocarse desde el cliente anónimo como RPC.
revoke all on function public.is_admin() from public;
revoke all on function public.has_any_role(public.user_role[]) from public;
revoke all on function public.is_conversation_member(uuid) from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.has_any_role(public.user_role[]) to authenticated;
grant execute on function public.is_conversation_member(uuid) to authenticated;

grant execute on function public.issue_queue_ticket(uuid) to authenticated;
grant execute on function public.call_next_ticket() to authenticated;
grant execute on function public.complete_ticket(uuid, public.ticket_status) to authenticated;
grant execute on function public.create_order_with_items(text, text, public.order_mode, uuid, text, numeric, jsonb, boolean) to authenticated;
grant execute on function public.update_order_status(uuid, public.order_status) to authenticated;
grant execute on function public.register_payment(uuid, public.payment_method, numeric, text) to authenticated;
grant execute on function public.create_conversation(text, uuid[]) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.get_top_products(timestamptz, timestamptz, integer) to authenticated;
grant execute on function public.get_dashboard_stats(timestamptz, timestamptz) to authenticated;
grant execute on function public.get_sales_report(date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- 14. CAMBIO DE ROL DESDE LA APP (definido al final para usar is_admin)
-- ---------------------------------------------------------------------------
create or replace function public.set_user_role(
  p_user_id uuid,
  p_role    public.user_role
)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_profile public.profiles%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Solo un administrador puede cambiar roles';
  end if;

  update public.profiles
  set role = p_role
  where id = p_user_id
  returning * into v_profile;

  if not found then
    raise exception 'El usuario no existe';
  end if;

  return v_profile;
end;
$$;

revoke all on function public.set_user_role(uuid, public.user_role) from public;
grant execute on function public.set_user_role(uuid, public.user_role) to authenticated;

-- ---------------------------------------------------------------------------
-- 15. ROLES DEL SISTEMA (configuración, no datos de prueba)
-- ---------------------------------------------------------------------------
insert into public.roles (name, description) values
  ('administrador', 'Acceso completo al sistema'),
  ('cajero', 'Pedidos, pagos, colas y reportes'),
  ('cocinero', 'Pedidos y pantalla de cocina'),
  ('mesero', 'Mesas, pedidos y colas')
on conflict (name) do nothing;
