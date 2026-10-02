import { supabase } from '../lib/supabase';

export type ResultadoJuego = {
  primerIntento: boolean;
  descuentoAplicado: boolean;
};

const porcentajes: Record<'ahorcado' | 'memotest' | 'atrapa_pedidos', number> = {
  ahorcado: 10,
  memotest: 15,
  atrapa_pedidos: 20,
};

export async function registrarResultadoJuego(
  pedidoId: string,
  clienteId: string,
  juego: keyof typeof porcentajes,
  gano: boolean,
): Promise<ResultadoJuego> {
  const { data: cliente, error: errorCliente } = await supabase
    .from('usuarios')
    .select('perfil')
    .eq('id', clienteId)
    .maybeSingle();
  if (errorCliente) throw errorCliente;
  if (cliente?.perfil !== 'cliente_registrado') {
    throw new Error('Solo los clientes registrados pueden obtener descuentos.');
  }

  const { data: pedido, error: errorPedido } = await supabase
    .from('pedidos')
    .select('id, cliente_id, descuento_jugado')
    .eq('id', pedidoId)
    .eq('cliente_id', clienteId)
    .maybeSingle();
  if (errorPedido) throw errorPedido;
  if (!pedido) throw new Error('El pedido no corresponde al cliente.');

  const { error: errorIntento } = await supabase
    .from('intentos_juegos')
    .insert({ pedido_id: pedidoId, cliente_id: clienteId, juego, gano });

  if (errorIntento) {
    if (errorIntento.code === '23505') {
      return { primerIntento: false, descuentoAplicado: false };
    }
    throw errorIntento;
  }

  if (!gano || pedido.descuento_jugado) {
    return { primerIntento: true, descuentoAplicado: false };
  }

  const { data: pedidoActualizado, error: errorDescuento } = await supabase
    .from('pedidos')
    .update({ descuento_jugado: true, descuento_porcentaje: porcentajes[juego] })
    .eq('id', pedidoId)
    .eq('cliente_id', clienteId)
    .eq('descuento_jugado', false)
    .select('id')
    .maybeSingle();

  if (errorDescuento) throw errorDescuento;

  return {
    primerIntento: true,
    descuentoAplicado: Boolean(pedidoActualizado),
  };
}
