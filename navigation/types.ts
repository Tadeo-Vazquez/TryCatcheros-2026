export type AuthStackParamList = {
  Login: undefined;
  Registro: undefined;
  RegistroAnonimo: undefined;
  Inicio: undefined;
};

export type AppStackParamList = {
  Inicio: undefined;
  GestionMesas: undefined;
  CodigoIngreso: undefined;
  ListaEspera: { iniciarEscaneoMesa?: boolean } | undefined;
  AltaEmpleados: undefined;
  CargarProductos: undefined;
  GestionClientes: undefined;
  RegistroClienteMetre: undefined; 
  Menu: { numeroMesa?: string | undefined; editarPedidoId?: string };
  Pedidos: { pedidoId?: string; modoHistorial?: boolean } | undefined;
  JuegoAhorcado: { pedidoId: string };
  JuegoMemotest: { pedidoId: string };
  JuegoAtrapaPedidos: { pedidoId: string };
  ConsultasMozo: undefined;
  ResultadosEncuestas: { tipoGrafico?: 'barras' | 'circular' | 'lineal' } | undefined;
};
