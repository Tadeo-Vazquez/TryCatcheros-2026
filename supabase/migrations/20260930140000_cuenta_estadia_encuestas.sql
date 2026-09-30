alter type public.estado_pedido add value if not exists 'cuenta_entregada';
alter type public.estado_pedido add value if not exists 'pago_pendiente_confirmacion';

alter table public.pedidos
  add column if not exists lista_espera_id uuid references public.lista_espera(id);

create index if not exists pedidos_lista_espera_id_idx
  on public.pedidos(lista_espera_id);

update public.pedidos p
set lista_espera_id = (
  select le.id
  from public.lista_espera le
  where le.cliente_id = p.cliente_id
    and le.mesa_id = p.mesa_id
    and le.estado = 'asignado'
    and le.creado_en <= coalesce(p.created_at, now())
  order by le.creado_en desc
  limit 1
)
where p.lista_espera_id is null;

create table if not exists public.respuestas_encuesta (
  lista_espera_id uuid primary key references public.lista_espera(id) on delete cascade,
  cliente_id uuid not null references public.usuarios(id) on delete cascade,
  calificacion smallint not null check (calificacion between 1 and 5),
  calificacion_comida smallint not null check (calificacion_comida between 1 and 5),
  calificacion_atencion smallint not null check (calificacion_atencion between 1 and 5),
  calificacion_ambiente smallint not null check (calificacion_ambiente between 1 and 5),
  recomendacion smallint not null check (recomendacion between 0 and 10),
  comentario text check (comentario is null or char_length(comentario) <= 500),
  creada_en timestamptz not null default now()
);

alter table public.respuestas_encuesta
  add column if not exists calificacion_comida smallint not null default 3 check (calificacion_comida between 1 and 5),
  add column if not exists calificacion_atencion smallint not null default 3 check (calificacion_atencion between 1 and 5),
  add column if not exists calificacion_ambiente smallint not null default 3 check (calificacion_ambiente between 1 and 5),
  add column if not exists recomendacion smallint not null default 5 check (recomendacion between 0 and 10);

alter table public.respuestas_encuesta enable row level security;
revoke all on table public.respuestas_encuesta from public, anon, authenticated;

create or replace function public.solicitar_cuenta_estadia(
  p_lista_espera_id uuid,
  p_cliente_id uuid,
  p_propina_porcentaje integer
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  pedidos_actualizados integer;
begin
  if p_propina_porcentaje not in (0, 5, 10, 15, 20) then
    raise exception 'El porcentaje de propina no es válido.';
  end if;

  if not exists (
    select 1
    from public.lista_espera
    where id = p_lista_espera_id
      and cliente_id = p_cliente_id
      and estado = 'asignado'
  ) then
    raise exception 'La estadía no está activa para este cliente.';
  end if;

  if exists (
    select 1
    from public.pedidos
    where lista_espera_id = p_lista_espera_id
      and estado not in ('recibido', 'rechazado', 'cancelado')
  ) then
    raise exception 'Hay pedidos de esta estadía que todavía no fueron recibidos.';
  end if;

  update public.pedidos
  set estado = 'cuenta_solicitada',
      propina_porcentaje = p_propina_porcentaje,
      total_final = round(
        subtotal
        * (100 - case when descuento_jugado then descuento_porcentaje else 0 end)
        * (100 + p_propina_porcentaje)
        / 10000,
        2
      )
  where lista_espera_id = p_lista_espera_id
    and estado = 'recibido';

  get diagnostics pedidos_actualizados = row_count;
  if pedidos_actualizados = 0 then
    raise exception 'No hay pedidos recibidos para cobrar en esta estadía.';
  end if;

  return pedidos_actualizados;
end;
$$;

create or replace function public.entregar_cuenta_estadia(
  p_lista_espera_id uuid,
  p_mozo_id uuid
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  pedidos_actualizados integer;
begin
  if not exists (
    select 1 from public.usuarios u
    where u.id = p_mozo_id
      and lower(trim(coalesce(to_jsonb(u)->>'perfil_usuario', to_jsonb(u)->>'perfil', ''))) = 'mozo'
  ) then
    raise exception 'Solo un mozo puede entregar la cuenta.';
  end if;

  if exists (
    select 1 from public.pedidos
    where lista_espera_id = p_lista_espera_id
      and estado not in ('cuenta_solicitada', 'rechazado', 'cancelado')
  ) then
    raise exception 'Hay pedidos nuevos que todavía no fueron incluidos en la cuenta.';
  end if;

  update public.pedidos
  set estado = 'cuenta_entregada'
  where lista_espera_id = p_lista_espera_id
    and estado = 'cuenta_solicitada';

  get diagnostics pedidos_actualizados = row_count;
  if pedidos_actualizados = 0 then
    raise exception 'La cuenta ya fue entregada o no existe.';
  end if;
  return pedidos_actualizados;
end;
$$;

create or replace function public.cliente_informa_pago_estadia(
  p_lista_espera_id uuid,
  p_cliente_id uuid
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  pedidos_actualizados integer;
begin
  if not exists (
    select 1 from public.lista_espera
    where id = p_lista_espera_id
      and cliente_id = p_cliente_id
      and estado = 'asignado'
  ) then
    raise exception 'La estadía no está activa para este cliente.';
  end if;

  if exists (
    select 1 from public.pedidos
    where lista_espera_id = p_lista_espera_id
      and estado not in ('cuenta_entregada', 'rechazado', 'cancelado')
  ) then
    raise exception 'Hay pedidos fuera de la cuenta entregada.';
  end if;

  update public.pedidos
  set estado = 'pago_pendiente_confirmacion'
  where lista_espera_id = p_lista_espera_id
    and estado = 'cuenta_entregada';

  get diagnostics pedidos_actualizados = row_count;
  if pedidos_actualizados = 0 then
    raise exception 'La cuenta todavía no fue entregada.';
  end if;
  return pedidos_actualizados;
end;
$$;

create or replace function public.confirmar_pago_y_liberar_estadia(
  p_lista_espera_id uuid,
  p_mozo_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  estadia public.lista_espera%rowtype;
  pedidos_actualizados integer;
begin
  if not exists (
    select 1 from public.usuarios u
    where u.id = p_mozo_id
      and lower(trim(coalesce(to_jsonb(u)->>'perfil_usuario', to_jsonb(u)->>'perfil', ''))) = 'mozo'
  ) then
    raise exception 'Solo un mozo puede confirmar el pago.';
  end if;

  select * into estadia
  from public.lista_espera
  where id = p_lista_espera_id
    and estado = 'asignado'
  for update;

  if not found or estadia.mesa_id is null then
    raise exception 'No se encontró una estadía activa con mesa asignada.';
  end if;

  if exists (
    select 1 from public.pedidos
    where lista_espera_id = p_lista_espera_id
      and estado not in ('pago_pendiente_confirmacion', 'rechazado', 'cancelado')
  ) then
    raise exception 'Hay pedidos pendientes que impiden liberar la mesa.';
  end if;

  update public.pedidos
  set estado = 'pagado'
  where lista_espera_id = p_lista_espera_id
    and estado = 'pago_pendiente_confirmacion';

  get diagnostics pedidos_actualizados = row_count;
  if pedidos_actualizados = 0 then
    raise exception 'No hay pagos pendientes de confirmación.';
  end if;

  update public.mesas
  set disponibilidad = 'libre'
  where id = estadia.mesa_id;

  update public.lista_espera
  set estado = 'eliminado'
  where id = p_lista_espera_id
    and estado = 'asignado';

  return true;
end;
$$;

create or replace function public.encuesta_respondida(p_lista_espera_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.respuestas_encuesta
    where lista_espera_id = p_lista_espera_id
  );
$$;

create or replace function public.responder_encuesta(
  p_cliente_id uuid,
  p_lista_espera_id uuid,
  p_calificacion smallint,
  p_calificacion_comida smallint,
  p_calificacion_atencion smallint,
  p_calificacion_ambiente smallint,
  p_recomendacion smallint,
  p_comentario text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  filas_insertadas integer;
begin
  if p_calificacion not between 1 and 5
    or p_calificacion_comida not between 1 and 5
    or p_calificacion_atencion not between 1 and 5
    or p_calificacion_ambiente not between 1 and 5
    or p_recomendacion not between 0 and 10 then
    raise exception 'Una o más respuestas están fuera del rango permitido.';
  end if;

  if not exists (
    select 1 from public.lista_espera
    where id = p_lista_espera_id
      and cliente_id = p_cliente_id
  ) then
    raise exception 'La estadía no corresponde al cliente.';
  end if;

  insert into public.respuestas_encuesta (
    lista_espera_id,
    cliente_id,
    calificacion,
    calificacion_comida,
    calificacion_atencion,
    calificacion_ambiente,
    recomendacion,
    comentario
  ) values (
    p_lista_espera_id,
    p_cliente_id,
    p_calificacion,
    p_calificacion_comida,
    p_calificacion_atencion,
    p_calificacion_ambiente,
    p_recomendacion,
    nullif(btrim(p_comentario), '')
  )
  on conflict (lista_espera_id) do nothing;

  get diagnostics filas_insertadas = row_count;
  return filas_insertadas = 1;
end;
$$;

create or replace function public.obtener_resultados_encuesta()
returns table (
  calificacion smallint,
  calificacion_comida smallint,
  calificacion_atencion smallint,
  calificacion_ambiente smallint,
  recomendacion smallint,
  creada_en timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select
    e.calificacion,
    e.calificacion_comida,
    e.calificacion_atencion,
    e.calificacion_ambiente,
    e.recomendacion,
    e.creada_en
  from public.respuestas_encuesta e
  order by e.creada_en asc;
$$;

revoke all on function public.solicitar_cuenta_estadia(uuid, uuid, integer) from public, anon, authenticated;
revoke all on function public.entregar_cuenta_estadia(uuid, uuid) from public, anon, authenticated;
revoke all on function public.cliente_informa_pago_estadia(uuid, uuid) from public, anon, authenticated;
revoke all on function public.confirmar_pago_y_liberar_estadia(uuid, uuid) from public, anon, authenticated;
revoke all on function public.encuesta_respondida(uuid) from public, anon, authenticated;
revoke all on function public.responder_encuesta(uuid, uuid, smallint, smallint, smallint, smallint, smallint, text) from public, anon, authenticated;
revoke all on function public.obtener_resultados_encuesta() from public, anon, authenticated;

grant execute on function public.solicitar_cuenta_estadia(uuid, uuid, integer) to anon, authenticated;
grant execute on function public.entregar_cuenta_estadia(uuid, uuid) to anon, authenticated;
grant execute on function public.cliente_informa_pago_estadia(uuid, uuid) to anon, authenticated;
grant execute on function public.confirmar_pago_y_liberar_estadia(uuid, uuid) to anon, authenticated;
grant execute on function public.encuesta_respondida(uuid) to anon, authenticated;
grant execute on function public.responder_encuesta(uuid, uuid, smallint, smallint, smallint, smallint, smallint, text) to anon, authenticated;
grant execute on function public.obtener_resultados_encuesta() to anon, authenticated;