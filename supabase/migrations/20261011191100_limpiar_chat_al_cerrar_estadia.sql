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
    select 1
    from public.usuarios u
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
    select 1
    from public.pedidos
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

  delete from public.consultas_mozo
  where mesa_numero = (
    select m.numero
    from public.mesas m
    where m.id = estadia.mesa_id
  );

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
