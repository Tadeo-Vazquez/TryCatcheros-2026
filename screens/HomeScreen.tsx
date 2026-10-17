import { useCallback, useRef, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAudioPlayer } from 'expo-audio';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ActivityIndicator,
  FlatList,
  Modal,
} from "react-native";

import { useAuth } from "../lib/context/AuthContext";
import { supabase } from "../lib/supabase";
import type { AppStackParamList } from "../navigation/types";
import { modalService } from "../services/modal";
import { withLoading } from "../services/loadingHelper";
import { enviarMailRegistroFinalizado } from "../services/email";
import { notificarPerfiles, notificarUsuario } from "../src/services/notifications";
import QRScannerModal from "../components/QRScannerModal";
import PedidosScreen from "./PedidosScreen";

type ClientePendiente = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  foto_url?: string | null;
  estado_aprobacion: string;
};

type EsperaHome = {
  id: string;
  cliente_id: string;
  estado: string;
  creado_en: string;
  usuario?: { nombre?: string; apellido?: string; foto_url?: string | null };
};

type MesaLibre = {
  id: string;
  numero: number;
};

type IconName = React.ComponentProps<typeof Ionicons>["name"];

type Accion = {
  titulo: string;
  descripcion: string;
  icono: IconName;
  color: string;
  onPress?: () => void;
  disponible: boolean;
};

const nombresRol: Record<string, string> = {
  dueño: "Dueño",
  dueno: "Dueño",
  supervisor: "Supervisor",
  metre: "Metre",
  mozo: "Mozo",
  cocinero: "Cocinero",
  cantinero: "Cantinero",
  cliente: "Cliente registrado",
  cliente_registrado: "Cliente registrado",
  cliente_anonimo: "Cliente anónimo",
  anonimo: "Cliente anónimo",
};

export default function HomeScreen() {
  const { usuario, cerrarSesion } = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const perfil = usuario?.perfil?.trim().toLowerCase() || "";
  const logoutPlayer = useAudioPlayer(require('../assets/sonidos/logout.mp3'));
  const nombreRol = nombresRol[perfil] || usuario?.perfil || "Usuario";
  const esAdministrador =
    perfil === "dueño" || perfil === "supervisor" || perfil === "dueno";
  const esMetre = perfil === "metre";
  const esCliente =
    perfil === "cliente_registrado" ||
    perfil === "cliente_anonimo" ||
    perfil === "anonimo";
  const esCantinero = perfil === "cantinero";
  const esCocinero = perfil === "cocinero";
  const esMozo = perfil === "mozo";
  const clienteId = esCliente ? usuario?.id : undefined;
  const [tieneMesaAsignada, setTieneMesaAsignada] = useState(false);
  const [tieneSolicitudPendiente, setTieneSolicitudPendiente] = useState(false);
  const [tienePedidoActivo, setTienePedidoActivo] = useState(false);
  const [cargandoEstadoCliente, setCargandoEstadoCliente] = useState(
    Boolean(clienteId),
  );
  const [estadoClienteCargado, setEstadoClienteCargado] = useState(false);
  const [escanerClienteVisible, setEscanerClienteVisible] = useState(false);
  const [tipoEscaneoCliente, setTipoEscaneoCliente] = useState<"entrada" | "mesa">("entrada");
  const qrClienteProcesado = useRef(false);
  const pasoCliente = tieneMesaAsignada ? 2 : tieneSolicitudPendiente ? 1 : 0;
  const pasosCliente = [
    "Escanear QR de entrada",
    "Esperar asignación",
    "Escanear QR de mesa",
  ];
  const mensajePasoCliente = [
    "Escaneá el QR de entrada para sumarte a la lista de espera.",
    "Ya estás en la lista. El metre te asignará una mesa.",
    "Tu mesa ya está asignada. Escaneá su QR para abrir la carta.",
  ][pasoCliente];
  const iniciales =
    `${usuario?.nombre?.charAt(0) || ""}${usuario?.apellido?.charAt(0) || ""}`.toUpperCase() ||
    "U";

  const [clientesPendientes, setClientesPendientes] = useState<
    ClientePendiente[]
  >([]);
  const [cargandoClientes, setCargandoClientes] = useState(false);
  const [actualizandoClientes, setActualizandoClientes] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  // --- LÓGICA METRE ---
  const [esperasMetre, setEsperasMetre] = useState<EsperaHome[]>([]);
  const [mesasLibres, setMesasLibres] = useState<MesaLibre[]>([]);
  const [mesaParaAsignar, setMesaParaAsignar] = useState<EsperaHome | null>(
    null,
  );
  const [cargandoEsperas, setCargandoEsperas] = useState(false);

  const cargarEsperasYMesas = useCallback(async () => {
    const [esperasRes, mesasRes] = await Promise.all([
      supabase
        .from("lista_espera")
        .select(
          "id, cliente_id, estado, creado_en, usuario:usuarios(nombre, apellido, foto_url)",
        )
        .eq("estado", "pendiente")
        .order("creado_en", { ascending: true }),
      supabase
        .from("mesas")
        .select("id, numero")
        .eq("disponibilidad", "libre")
        .order("numero", { ascending: true }),
    ]);
    if (esperasRes.error) {
      console.error("Error consultando la lista de espera del home:", esperasRes.error);
    } else {
      setEsperasMetre((esperasRes.data ?? []) as EsperaHome[]);
    }
    if (mesasRes.error) {
      console.error("Error consultando las mesas libres del home:", mesasRes.error);
    } else {
      setMesasLibres((mesasRes.data ?? []) as MesaLibre[]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (esMetre || esAdministrador) {
        setCargandoEsperas(true);
        void cargarEsperasYMesas().finally(() => setCargandoEsperas(false));
        const canalMetre = supabase
          .channel("home_esperas_realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "lista_espera" },
            () => void cargarEsperasYMesas(),
          )
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "mesas" },
            () => void cargarEsperasYMesas(),
          )
          .subscribe();
        return () => {
          void supabase.removeChannel(canalMetre);
        };
      }
    }, [esAdministrador, esMetre, cargarEsperasYMesas]),
  );

  const eliminarEspera = (espera: EsperaHome) => {
    const nombreCompleto =
      [espera.usuario?.apellido, espera.usuario?.nombre]
        .filter(Boolean)
        .join(", ") || "este cliente";
    modalService.show({
      title: "Rechazar cliente",
      message: `¿Deseas eliminar a ${nombreCompleto} de la lista de espera?`,
      confirmText: "Rechazar",
      cancelText: "Cancelar",
      onConfirm: () => {
        void withLoading("ELIMINANDO...", async () => {
          await supabase
            .from("lista_espera")
            .update({ estado: "eliminado" })
            .eq("id", espera.id);
          setEsperasMetre((prev) => prev.filter((e) => e.id !== espera.id));
        });
      },
    });
  };

  const confirmarAsignacion = (mesa: MesaLibre) => {
    if (!mesaParaAsignar) return;
    const nombreCompleto =
      [mesaParaAsignar.usuario?.apellido, mesaParaAsignar.usuario?.nombre]
        .filter(Boolean)
        .join(", ") || "este cliente";

    modalService.show({
      title: "Confirmar asignación",
      message: `¿Deseas asignarle la mesa ${mesa.numero} a ${nombreCompleto}?`,
      confirmText: "Asignar mesa",
      cancelText: "Cancelar",
      onConfirm: () => {
        void withLoading("ASIGNANDO...", async () => {
          const { error } = await supabase.rpc("asignar_mesa_a_cliente", {
            p_espera_id: mesaParaAsignar.id,
            p_mesa_id: mesa.id,
          });
          if (error) {
            modalService.show({
              title: "Error",
              message:
                "La mesa pudo haber sido ocupada o el cliente eliminado.",
              showCancel: false,
              confirmText: "Aceptar",
            });
            return;
          }
          void notificarUsuario(mesaParaAsignar.cliente_id, {
            titulo: `Mesa ${mesa.numero} asignada`,
            mensaje: `El metre te asignó la mesa ${mesa.numero}.`,
            datos: { tipo: "mesa_asignada", mesa: String(mesa.numero) },
          }).catch(console.warn);

          setMesaParaAsignar(null);
          void cargarEsperasYMesas();
        });
      },
    });
  };

  const renderEsperaMetre = ({ item }: { item: EsperaHome }) => {
    const nombreCompleto =
      [item.usuario?.apellido, item.usuario?.nombre]
        .filter(Boolean)
        .join(", ") || "Cliente Anónimo";

    return (
      <View style={styles.clienteCard}>
        {item.usuario?.foto_url ? (
          <Image
            source={{ uri: item.usuario.foto_url }}
            style={styles.fotoCli}
          />
        ) : (
          <View style={styles.fotoVaciaCli}>
            <Ionicons name="person" size={28} color="#FFF7ED" />
          </View>
        )}
        <View style={styles.datosCli}>
          <Text style={styles.nombreCli} numberOfLines={1}>
            {nombreCompleto}
          </Text>
          <Text style={styles.emailCli} numberOfLines={1}>
            Esperando mesa
          </Text>
          <View style={styles.accionesCli}>
            <Pressable
              style={[styles.accionBtn, styles.btnAceptar]}
              onPress={() => setMesaParaAsignar(item)}
            >
              <Text style={styles.accionTexto}>Asignar</Text>
            </Pressable>
            <Pressable
              style={[styles.accionBtn, styles.btnRechazar]}
              onPress={() => eliminarEspera(item)}
            >
              <Text style={styles.accionTexto}>Rechazar</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  // --- INICIO LÓGICA ESCÁNER QR DE MESA (EMPLEADOS) ---
  const [escanerMesaVisible, setEscanerMesaVisible] = useState(false);

  const procesarQRMesaEmpleado = async (data: string) => {
    setEscanerMesaVisible(false);

    // Extraer el número de mesa del QR (formato: trycatcheros:mesa-numero:X)
    const contenido = data.replace(/^\uFEFF/, "").trim();
    const coincidencia = contenido.match(
      /^trycatcheros\s*:\s*mesa\s*-\s*numero\s*:\s*(\d+)$/i,
    );
    const numeroEscaneado = coincidencia?.[1]?.replace(/^0+(?=\d)/, "").trim();

    if (!numeroEscaneado) {
      modalService.show({
        title: "Código inválido",
        message:
          "El código QR escaneado no corresponde a una mesa válida del local.",
        confirmText: "Aceptar",
        showCancel: false,
      });
      return;
    }

    void withLoading("CONSULTANDO MESA...", async () => {
      const { data: mesaInfo, error } = await supabase
        .from("mesas")
        .select("numero, comensales, tipo, disponibilidad")
        .eq("numero", Number(numeroEscaneado))
        .maybeSingle();

      if (error || !mesaInfo) {
        modalService.show({
          title: "Mesa no encontrada",
          message: `No se encontró información para la mesa #${numeroEscaneado}.`,
          confirmText: "Aceptar",
          showCancel: false,
        });
        return;
      }

      // Formatear tipo de mesa para mostrar
      const tipoFormateado =
        mesaInfo.tipo === "movilidad_reducida"
          ? "Movilidad reducida"
          : mesaInfo.tipo === "vip"
            ? "VIP"
            : "Estándar";

      // Mostrar la información al empleado según el requerimiento
      modalService.show({
        title: `Información - Mesa #${mesaInfo.numero}`,
        message: `Estado: ${mesaInfo.disponibilidad.toUpperCase()}\nCapacidad: ${mesaInfo.comensales} comensales\nTipo: ${tipoFormateado}`,
        confirmText: "Cerrar",
        showCancel: false,
      });
    });
  };
  // --- INICIO LÓGICA DUEÑO/SUPERVISOR ---
  const cargarClientesPendientes = useCallback(async () => {
    const { data, error } = await supabase
      .from("usuarios")
      .select("id, nombre, apellido, email, foto_url, estado_aprobacion")
      .eq("perfil", "cliente_registrado")
      .eq("estado_aprobacion", "pendiente")
      .order("apellido", { ascending: true });
    if (!error) setClientesPendientes((data ?? []) as ClientePendiente[]);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (esAdministrador) {
        setCargandoClientes(true);
        void cargarClientesPendientes().finally(() =>
          setCargandoClientes(false),
        );

        const canal = supabase
          .channel("home_pendientes_realtime")
          .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "usuarios" },
            () => {
              void cargarClientesPendientes();
            },
          )
          .subscribe();

        return () => {
          void supabase.removeChannel(canal);
        };
      }
    }, [esAdministrador, cargarClientesPendientes]),
  );

  const actualizarEstadoCliente = (
    cliente: ClientePendiente,
    estado: "aprobado" | "rechazado",
  ) => {
    modalService.show({
      title: `${estado === "aprobado" ? "Aceptar" : "Rechazar"} cliente`,
      message: `¿Deseas ${estado === "aprobado" ? "aceptar" : "rechazar"} a ${cliente.nombre} ${cliente.apellido}?`,
      confirmText: estado === "aprobado" ? "Aceptar" : "Rechazar",
      cancelText: "Cancelar",
      onConfirm: () => {
        void withLoading("ACTUALIZANDO...", async () => {
          setProcesandoId(cliente.id);
          const { error } = await supabase
            .from("usuarios")
            .update({ estado_aprobacion: estado })
            .eq("id", cliente.id);
          if (error) throw error;

          if (estado === "aprobado") {
            void notificarUsuario(cliente.id, {
              titulo: "Registro aprobado",
              mensaje:
                "Tu registro fue aprobado. Ya podés ingresar a la aplicación.",
              datos: { tipo: "registro_aprobado" },
            }).catch(console.warn);
          }
          void enviarMailRegistroFinalizado(
            cliente.email,
            `${cliente.nombre} ${cliente.apellido}`,
            estado,
          ).catch(console.error);
          setClientesPendientes((actuales) =>
            actuales.filter((c) => c.id !== cliente.id),
          );
        }).finally(() => setProcesandoId(null));
      },
    });
  };

  const renderClientePendiente = ({ item }: { item: ClientePendiente }) => {
    const procesando = procesandoId === item.id;
    const nombreCompleto = [item.apellido, item.nombre]
      .filter(Boolean)
      .join(", ");
    return (
      <View style={styles.clienteCard}>
        {item.foto_url ? (
          <Image source={{ uri: item.foto_url }} style={styles.fotoCli} />
        ) : (
          <View style={styles.fotoVaciaCli}>
            <Ionicons name="person" size={28} color="#FFF7ED" />
          </View>
        )}
        <View style={styles.datosCli}>
          {/* Cambiamos el texto para que use la constante */}
          <Text style={styles.nombreCli} numberOfLines={1}>
            {nombreCompleto}
          </Text>
          <Text style={styles.emailCli} numberOfLines={1}>
            {item.email}
          </Text>
          <View style={styles.accionesCli}>
            <Pressable
              style={[styles.accionBtn, styles.btnAceptar]}
              onPress={() => actualizarEstadoCliente(item, "aprobado")}
              disabled={procesando}
            >
              <Text style={styles.accionTexto}>Aceptar</Text>
            </Pressable>
            <Pressable
              style={[styles.accionBtn, styles.btnRechazar]}
              onPress={() => actualizarEstadoCliente(item, "rechazado")}
              disabled={procesando}
            >
              <Text style={styles.accionTexto}>Rechazar</Text>
            </Pressable>
          </View>
          {procesando && (
            <ActivityIndicator color="#F4A261" style={styles.indicadorCli} />
          )}
        </View>
      </View>
    );
  };

  const cargarEstadoCliente = useCallback(async () => {
    if (!clienteId) return;

    setCargandoEstadoCliente(true);
    try {
      const [esperaRes, pedidoRes] = await Promise.all([
        supabase
          .from("lista_espera")
          .select("estado")
          .eq("cliente_id", clienteId)
          .in("estado", ["pendiente", "asignado"])
          .limit(1)
          .maybeSingle(),
        supabase
          .from("pedidos")
          .select("id")
          .eq("cliente_id", clienteId)
          .neq("estado", "pagado")
          .limit(1)
          .maybeSingle(),
      ]);

      if (esperaRes.error) {
        console.error("Error consultando el estado de la espera:", esperaRes.error);
      } else {
        setTieneMesaAsignada(esperaRes.data?.estado === "asignado");
        setTieneSolicitudPendiente(esperaRes.data?.estado === "pendiente");
      }

      if (pedidoRes.error) {
        console.error("Error consultando el pedido activo:", pedidoRes.error);
      } else {
        setTienePedidoActivo(Boolean(pedidoRes.data));
      }
      setEstadoClienteCargado(!esperaRes.error && !pedidoRes.error);
    } catch (error) {
      console.error("Error cargando el estado de mesa y pedido:", error);
      setEstadoClienteCargado(false);
    } finally {
      setCargandoEstadoCliente(false);
    }
  }, [clienteId]);

  const solicitarMesaDesdeHome = async () => {
    if (!usuario?.id) return;
    try {
      const { data: existente, error: consultaError } = await supabase
        .from("lista_espera")
        .select("id, estado")
        .eq("cliente_id", usuario.id)
        .in("estado", ["pendiente", "asignado"])
        .maybeSingle();
      if (consultaError) throw consultaError;

      if (existente) {
        if (existente.estado === "asignado") {
          modalService.show({
            title: "Mesa ya asignada",
            message: "Ya tenés una mesa asignada. Escaneá el QR de esa mesa.",
            confirmText: "Aceptar",
            showCancel: false,
          });
        } else {
          modalService.show({
            title: "Solicitud existente",
            message: "Ya estás en la lista de espera.",
            confirmText: "Aceptar",
            showCancel: false,
          });
        }
        await cargarEstadoCliente();
        return;
      }

      const { error } = await supabase
        .from("lista_espera")
        .insert({ cliente_id: usuario.id, estado: "pendiente" });
      if (error) throw error;

      void notificarPerfiles(["metre"], {
        titulo: "Nuevo cliente en espera",
        mensaje: `${usuario.nombre ?? "Un cliente"} solicitó una mesa.`,
        datos: { tipo: "lista_espera" },
      }).catch((notificationError: unknown) =>
        console.warn("No se pudo notificar al metre:", notificationError),
      );
      modalService.show({
        title: "Solicitud enviada",
        message: "Ya estás en la lista de espera. El metre te asignará una mesa cuando haya disponibilidad.",
        confirmText: "Aceptar",
        showCancel: false,
      });
      await cargarEstadoCliente();
    } catch (error: unknown) {
      console.error("Error registrando cliente en espera desde el inicio:", error);
      modalService.show({
        title: "No se pudo completar la acción",
        message: "No se pudo registrar la solicitud. Revisá la conexión e intentá nuevamente.",
        confirmText: "Aceptar",
        showCancel: false,
      });
    }
  };

  const procesarQRCliente = async (data: string) => {
    if (qrClienteProcesado.current) return;
    qrClienteProcesado.current = true;
    setEscanerClienteVisible(false);

    if (tipoEscaneoCliente === "entrada") {
      if (data.trim() !== "trycatcheros:entrada") {
        modalService.show({
          title: "Código inválido",
          message: "El código no corresponde al ingreso del local.",
          confirmText: "Aceptar",
          showCancel: false,
        });
        return;
      }

      modalService.show({
        title: "QR de ingreso",
        message: "Elegí si querés solicitar mesa o consultar los resultados de encuestas anteriores.",
        confirmText: "Solicitar mesa",
        cancelText: "Ver encuestas",
        onConfirm: () => void solicitarMesaDesdeHome(),
        onCancel: () => navigation.navigate("ResultadosEncuestas"),
      });
      return;
    }

    const contenido = data.replace(/^\uFEFF/, "").trim();
    const coincidencia = contenido.match(
      /^trycatcheros\s*:\s*mesa\s*-\s*numero\s*:\s*(\d+)$/i,
    );
    const numeroEscaneado = coincidencia?.[1]?.replace(/^0+(?=\d)/, "").trim();
    if (!numeroEscaneado || !clienteId) {
      modalService.show({
        title: "QR de mesa inválido",
        message: "El QR no corresponde a una mesa válida.",
        confirmText: "Aceptar",
        showCancel: false,
      });
      return;
    }

    const { data: asignacion, error } = await supabase
      .from("lista_espera")
      .select("mesa:mesas!lista_espera_mesa_id_fkey(numero)")
      .eq("cliente_id", clienteId)
      .eq("estado", "asignado")
      .maybeSingle();
    if (error) {
      console.error("Error verificando la mesa asignada:", error);
      modalService.show({
        title: "No se pudo completar la acción",
        message: "No se pudo verificar la mesa asignada. Intentá nuevamente.",
        confirmText: "Aceptar",
        showCancel: false,
      });
      return;
    }

    const relacion = (asignacion as {
      mesa?: { numero?: number } | { numero?: number }[] | null;
    } | null)?.mesa;
    const mesaAsignada = Array.isArray(relacion) ? relacion[0] : relacion;
    const numeroAsignado = mesaAsignada?.numero === undefined
      ? undefined
      : String(mesaAsignada.numero).trim().replace(/^0+(?=\d)/, "");
    if (numeroEscaneado !== numeroAsignado) {
      modalService.show({
        title: "QR de mesa inválido",
        message: "El QR no corresponde a la mesa que te asignó el metre.",
        confirmText: "Aceptar",
        showCancel: false,
      });
      return;
    }

    navigation.navigate("Menu", { numeroMesa: numeroEscaneado });
  };

  useFocusEffect(
    useCallback(() => {
      if (!clienteId) return;

      void cargarEstadoCliente();
      const canal = supabase
        .channel(`home_lista_espera_${clienteId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "lista_espera",
            filter: `cliente_id=eq.${clienteId}`,
          },
          () => void cargarEstadoCliente(),
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pedidos",
            filter: `cliente_id=eq.${clienteId}`,
          },
          () => void cargarEstadoCliente(),
        )
        .subscribe();

      return () => {
        void supabase.removeChannel(canal);
      };
    }, [cargarEstadoCliente, clienteId]),
  );

  const acciones: Accion[] = esAdministrador
    ? [
        {
          titulo: "Gestionar mesas",
          descripcion: "Disponibilidad y configuración del salón",
          icono: "grid-outline",
          color: "#F4A261",
          onPress: () => navigation.navigate("GestionMesas"),
          disponible: true,
        },
        {
          titulo: "Clientes pendientes",
          descripcion: "Revisá solicitudes de nuevos clientes",
          icono: "people-outline",
          color: "#E9C46A",
          onPress: () => navigation.navigate("GestionClientes"),
          disponible: true,
        },
        {
          titulo: "Agregar empleado",
          descripcion: "Registrá integrantes del equipo",
          icono: "person-add-outline",
          color: "#E76F51",
          onPress: () => navigation.navigate("AltaEmpleados"),
          disponible: true,
        },
      ]
    : esMetre
      ? [
          {
            titulo: "Lista de espera",
            descripcion: "Eliminá clientes o asignales una mesa disponible",
            icono: "people-outline",
            color: "#F4A261",
            onPress: () => navigation.navigate("ListaEspera"),
            disponible: true,
          },
          {
            titulo: "Registrar cliente",
            descripcion: "Alta de un nuevo cliente registrado en el local",
            icono: "person-add-outline",
            color: "#E76F51",
            onPress: () => navigation.navigate("RegistroClienteMetre"),
            disponible: true,
          },
          {
            titulo: "Consultar Mesa",
            descripcion: "Escaneá el QR para ver la información de la mesa",
            icono: "qr-code-outline",
            color: "#E9C46A",
            onPress: () => setEscanerMesaVisible(true),
            disponible: true,
          },
        ]
      : esCocinero || esCantinero
        ? [
            {
              titulo: esCantinero ? "Agregar bebida" : "Agregar comida",
              descripcion: "Cargá productos para la carta",
              icono: esCantinero ? "wine-outline" : "restaurant-outline",
              color: "#F4A261",
              onPress: () => navigation.navigate("CargarProductos"),
              disponible: true,
            },
            {
              titulo: "Mi sector",
              descripcion: "Revisá los pedidos confirmados para tu sector",
              icono: "clipboard-outline",
              color: "#E9C46A",
              onPress: () => navigation.navigate("Pedidos"),
              disponible: true,
            },
          ]
        : esMozo
          ? []
          : esCliente
            ? []
            : [
                {
                  titulo: "Mis reservas",
                  descripcion: "Consultá tus próximas visitas",
                  icono: "calendar-outline",
                  color: "#F4A261",
                  disponible: false,
                },
                {
                  titulo: "Carta del restaurante",
                  descripcion: "Explorá comidas y bebidas disponibles",
                  icono: "book-outline",
                  color: "#E9C46A",
                  disponible: false,
                },
              ];

  const handleLogoutRequest = () => {
    modalService.show({
      title: "Cerrar sesión",
      message: "¿Deseas salir de tu cuenta?",
      confirmText: "Sí, cerrar sesión",
      cancelText: "Cancelar",
      onConfirm: async () => {
        logoutPlayer.seekTo(0);
        logoutPlayer.play();
        await withLoading("CERRANDO SESIÓN", async () => {
          await new Promise((resolve) => setTimeout(resolve, 700));
          cerrarSesion();
        });
      },
    });
  };

  return (
    <LinearGradient
      colors={["#C27800", "#814C44", "#460000"]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ENCABEZADO COMÚN PARA TODOS LOS ROLES */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.eyebrow}>TRY CATCHEROS</Text>
            <Text style={styles.greeting}>
              Hola, {usuario?.nombre || "usuario"}
            </Text>
          </View>
          <Pressable
            onPress={handleLogoutRequest}
            style={styles.logoutIcon}
            accessibilityRole="button"
          >
            <Ionicons name="log-out-outline" size={22} color="#FFF7ED" />
          </Pressable>
        </View>

        <View style={[styles.profileCard, esCliente && styles.clientProfileCard]}>
          {usuario?.foto_url ? (
            <Image
              source={{ uri: usuario.foto_url }}
              style={styles.avatarImage}
            />
          ) : (
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{iniciales}</Text>
            </View>
          )}
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>
              {usuario?.nombre} {usuario?.apellido}
            </Text>
            <View style={styles.rolePill}>
              <Ionicons
                name={
                  esAdministrador || esMetre
                    ? "shield-checkmark"
                    : "person-circle-outline"
                }
                size={15}
                color="#F4A261"
              />
              <Text style={styles.roleText}>{nombreRol}</Text>
            </View>
          </View>
          {esCliente && (
            <View style={styles.profileHistoryAction}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Historial de pedidos"
                style={({ pressed }) => [
                  styles.profileHistoryButton,
                  pressed && styles.shortcutSquarePressed,
                ]}
                onPress={() =>
                  navigation.navigate("Pedidos", { modoHistorial: true })
                }
              >
                <Ionicons name="time-outline" size={23} color="#FFF7ED" />
              </Pressable>
              <Text style={styles.profileHistoryLabel}>Historial</Text>
            </View>
          )}
        </View>

        {esAdministrador ? (
          /* --- VISTA EXCLUSIVA DUEÑO/SUPERVISOR --- */
          <View style={styles.adminMainContainer}>
            <View style={styles.shortcutGridDueno}>
              <View style={styles.shortcutItem}>
                <Pressable
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => navigation.navigate("GestionMesas")}
                >
                  <Ionicons name="grid-outline" size={28} color="#F4A261" />
                </Pressable>
                <Text style={styles.shortcutLabel}>Gestión de{"\n"}Mesas</Text>
              </View>
              <View style={styles.shortcutItem}>
                <Pressable
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => setEscanerMesaVisible(true)}
                >
                  <Ionicons name="qr-code-outline" size={28} color="#F4A261" />
                </Pressable>
                <Text style={styles.shortcutLabel}>Escanear{"\n"}Mesa</Text>
              </View>
              <View style={styles.shortcutItem}>
                <Pressable
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => navigation.navigate("AltaEmpleados")}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={28}
                    color="#F4A261"
                  />
                </Pressable>
                <Text style={styles.shortcutLabel}>Alta de{"\n"}Empleados</Text>
              </View>
              <View style={styles.shortcutItem}>
                <Pressable
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => navigation.navigate("GestionClientes")}
                >
                  <Ionicons name="people-outline" size={28} color="#F4A261" />
                </Pressable>
                <Text style={styles.shortcutLabel}>
                  Aceptados y{"\n"}Rechazados
                </Text>
              </View>
            </View>

            <View style={styles.metreSummary}>
              <View style={styles.metreSummaryCard}>
                <View style={styles.metreSummaryIcon}>
                  <Ionicons name="time-outline" size={22} color="#F4A261" />
                </View>
                <View>
                  <Text style={styles.metreSummaryCount}>{esperasMetre.length}</Text>
                  <Text style={styles.metreSummaryLabel}>En espera</Text>
                </View>
              </View>
              <View style={styles.metreSummaryCard}>
                <View style={styles.metreSummaryIcon}>
                  <Ionicons name="grid-outline" size={22} color="#65B6A8" />
                </View>
                <View>
                  <Text style={styles.metreSummaryCount}>{mesasLibres.length}</Text>
                  <Text style={styles.metreSummaryLabel}>Mesas libres</Text>
                </View>
              </View>
            </View>

            <View style={styles.pendingListWrapper}>
              <View style={styles.pendingHeaderRow}>
                <View style={styles.pendingTitleGroup}>
                  <Text style={styles.pendingSectionTitle}>
                    Clientes Pendientes
                  </Text>
                  <View style={styles.badgeCount}>
                    <Text style={styles.badgeCountText}>
                      {clientesPendientes.length}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => {
                    setActualizandoClientes(true);
                    void cargarClientesPendientes().finally(() =>
                      setActualizandoClientes(false),
                    );
                  }}
                >
                  <Ionicons
                    name="reload"
                    size={20}
                    color={actualizandoClientes ? "#B38A76" : "#FFF7ED"}
                  />
                </Pressable>
              </View>

              {cargandoClientes ? (
                <View style={styles.centerEmpty}>
                  <ActivityIndicator size="large" color="#F4A261" />
                </View>
              ) : (
                <FlatList
                  data={clientesPendientes}
                  keyExtractor={(item) => item.id}
                  renderItem={renderClientePendiente}
                  scrollEnabled={false}
                  contentContainerStyle={
                    clientesPendientes.length
                      ? styles.pendingListContent
                      : styles.centerEmpty
                  }
                  ListEmptyComponent={
                    <View style={styles.centerEmpty}>
                      <Ionicons
                        name="checkmark-done-circle-outline"
                        size={44}
                        color="#F4A261"
                      />
                      <Text style={styles.emptyPendingText}>
                        No hay clientes pendientes de aprobación en este
                        momento.
                      </Text>
                    </View>
                  }
                />
              )}
            </View>
          </View>
        ) : esMetre ? (
          /* --- VISTA EXCLUSIVA METRE --- */
          <View style={styles.adminMainContainer}>
            {/* Solo 2 botones estilo Cuenta DNI, centrados */}
            <View
              style={[
                styles.shortcutGrid,
                { justifyContent: "center", gap: 40 },
              ]}
            >
              <View style={styles.shortcutItem}>
                <Pressable
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => navigation.navigate("RegistroClienteMetre")}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={28}
                    color="#F4A261"
                  />
                </Pressable>
                <Text style={styles.shortcutLabel}>Registrar{"\n"}Cliente</Text>
              </View>
              <View style={styles.shortcutItem}>
                <Pressable
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => setEscanerMesaVisible(true)}
                >
                  <Ionicons name="qr-code-outline" size={28} color="#F4A261" />
                </Pressable>
                <Text style={styles.shortcutLabel}>Consultar{"\n"}Mesa</Text>
              </View>
            </View>

            <View style={styles.pendingListWrapper}>
              <View style={styles.pendingHeaderRow}>
                <View style={styles.pendingTitleGroup}>
                  <Text style={styles.pendingSectionTitle}>
                    Lista de Espera
                  </Text>
                  <View style={styles.badgeCount}>
                    <Text style={styles.badgeCountText}>
                      {esperasMetre.length}
                    </Text>
                  </View>
                </View>
                <View style={styles.metreRealtime}>
                  <View style={styles.metreRealtimeDot} />
                  <Text style={styles.metreRealtimeText}>En tiempo real</Text>
                </View>
              </View>

              {cargandoEsperas ? (
                <View style={styles.centerEmpty}>
                  <ActivityIndicator size="large" color="#F4A261" />
                </View>
              ) : (
                <FlatList
                  data={esperasMetre}
                  keyExtractor={(item) => item.id}
                  renderItem={renderEsperaMetre}
                  scrollEnabled={false}
                  contentContainerStyle={
                    esperasMetre.length
                      ? styles.pendingListContent
                      : styles.centerEmpty
                  }
                  ListEmptyComponent={
                    <View style={styles.metreEmptyState}>
                      <Ionicons
                        name="checkmark-done-circle-outline"
                        size={60}
                        color="#F4A261"
                      />
                      <Text style={styles.metreEmptyTitle}>Nada para hacer</Text>
                      <Text style={styles.metreEmptyText}>
                        No hay clientes esperando.{"\n"}
                        {mesasLibres.length
                          ? `Hay ${mesasLibres.length} ${mesasLibres.length === 1 ? "mesa libre" : "mesas libres"} para asignar.`
                          : "No hay mesas libres para asignar en este momento."}
                      </Text>
                    </View>
                  }
                />
              )}
            </View>
          </View>
        ) : esCocinero || esCantinero ? (
          <View style={styles.adminMainContainer}>
            <View style={styles.shortcutGrid}>
              <View style={styles.shortcutItem}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    esCantinero ? "Agregar bebida" : "Agregar comida"
                  }
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => navigation.navigate("CargarProductos")}
                >
                  <Ionicons
                    name={esCantinero ? "wine-outline" : "restaurant-outline"}
                    size={28}
                    color="#F4A261"
                  />
                </Pressable>
                <Text style={styles.shortcutLabel}>
                  {esCantinero ? "Agregar\nbebida" : "Agregar\ncomida"}
                </Text>
              </View>
            </View>
            <PedidosScreen modoInicioSector />
          </View>
        ) : esMozo ? (
          <View style={styles.adminMainContainer}>
            <View style={styles.shortcutGrid}>
              <View style={styles.shortcutItem}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Consultas de clientes"
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => navigation.navigate("ConsultasMozo")}
                >
                  <Ionicons name="chatbubbles-outline" size={28} color="#F4A261" />
                </Pressable>
                <Text style={styles.shortcutLabel}>Consultas de{"\n"}clientes</Text>
              </View>
              <View style={styles.shortcutItem}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Consultar mesa"
                  style={({ pressed }) => [
                    styles.shortcutSquare,
                    pressed && styles.shortcutSquarePressed,
                  ]}
                  onPress={() => setEscanerMesaVisible(true)}
                >
                  <Ionicons name="qr-code-outline" size={28} color="#F4A261" />
                </Pressable>
                <Text style={styles.shortcutLabel}>Consultar{"\n"}mesa</Text>
              </View>
            </View>
            <PedidosScreen modoInicioMozo />
          </View>
        ) : esCliente ? (
          <>
            {tienePedidoActivo ? (
              <PedidosScreen modoInicioCliente />
            ) : (
            <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                !estadoClienteCargado
                  ? "Estado de mesa y pedido no disponible"
                  : tieneMesaAsignada
                      ? "Escanear QR de mesa"
                      : tieneSolicitudPendiente
                        ? "Estás en lista de espera"
                        : "Solicitar mesa"
              }
              disabled={
                cargandoEstadoCliente ||
                !estadoClienteCargado ||
                tieneSolicitudPendiente
              }
              onPress={() => {
                if (!estadoClienteCargado) return;
                qrClienteProcesado.current = false;
                setTipoEscaneoCliente(tieneMesaAsignada ? "mesa" : "entrada");
                setEscanerClienteVisible(true);
              }}
              style={({ pressed }) => [
                styles.clientPrimaryButton,
                (cargandoEstadoCliente ||
                  !estadoClienteCargado ||
                  tieneSolicitudPendiente) &&
                  styles.actionDisabled,
                pressed &&
                  !cargandoEstadoCliente &&
                  estadoClienteCargado &&
                  !tieneSolicitudPendiente &&
                  styles.actionPressed,
              ]}
            >
              <View style={styles.clientPrimaryIcon}>
                <Ionicons
                  name={
                    !estadoClienteCargado
                      ? "alert-circle-outline"
                      : tieneSolicitudPendiente
                          ? "time-outline"
                          : "qr-code-outline"
                  }
                  size={38}
                  color="#F4A261"
                />
              </View>
              <Text style={styles.clientPrimaryTitle}>
                {!estadoClienteCargado
                  ? "Estado no disponible"
                  : tieneMesaAsignada
                      ? "Escanear QR de mesa"
                      : tieneSolicitudPendiente
                        ? "Estás en lista de espera"
                        : "Solicitar mesa"}
              </Text>
              <Text style={styles.clientPrimaryDescription}>
                {!estadoClienteCargado
                  ? "No pudimos verificar tu mesa y pedido. Volvé a intentar en unos momentos."
                  : tieneMesaAsignada
                      ? "Escaneá el código QR de tu mesa para ver la carta y pedir"
                      : tieneSolicitudPendiente
                        ? "Esperá a que el metre te asigne una mesa"
                        : "Escaneá el QR de entrada para sumarte a la lista de espera"}
              </Text>
              {cargandoEstadoCliente ? (
                <ActivityIndicator size="small" color="#F4A261" />
              ) : estadoClienteCargado && !tieneSolicitudPendiente ? (
                <Ionicons
                  name="arrow-forward-circle"
                  size={30}
                  color="#F4A261"
                />
              ) : null}
            </Pressable>
            {estadoClienteCargado && !tienePedidoActivo && (
              <View style={styles.clientProgressCard}>
                <Text style={styles.clientProgressTitle}>Progreso de ingreso</Text>
                {pasosCliente.map((paso, indice) => {
                  const completado = indice < pasoCliente;
                  const actual = indice === pasoCliente;
                  return (
                    <View key={paso} style={styles.clientProgressStep}>
                      <View style={styles.clientStepMarkerWrap}>
                        {indice < pasosCliente.length - 1 && (
                          <View
                            style={[
                              styles.clientStepConnector,
                              indice < pasoCliente && styles.clientStepConnectorComplete,
                            ]}
                          />
                        )}
                        <Ionicons
                          name={completado ? "checkmark-circle" : actual ? "radio-button-on" : "ellipse-outline"}
                          size={26}
                          color={completado || actual ? "#F4A261" : "rgba(255,247,237,0.42)"}
                        />
                      </View>
                      <View style={styles.clientStepCopy}>
                        <Text style={styles.clientStepEyebrow}>PASO {indice + 1}</Text>
                        <Text
                          style={[
                            styles.clientStepTitle,
                            actual && styles.clientStepTitleActive,
                          ]}
                        >
                          {paso}
                        </Text>
                      </View>
                      {actual && (
                        <View style={styles.clientStepBadge}>
                          <Text style={styles.clientStepBadgeText}>Ahora</Text>
                        </View>
                      )}
                    </View>
                  );
                })}
                <View style={styles.clientProgressMessage}>
                  <Ionicons name="information-circle-outline" size={20} color="#F4A261" />
                  <Text style={styles.clientProgressMessageText}>{mensajePasoCliente}</Text>
                </View>
              </View>
            )}
            </>
            )}
          </>
        ) : (
          /* --- VISTA PARA LOS DEMÁS ROLES --- */
          <>
            <View style={styles.sectionHeading}>
              <View>
                <Text style={styles.sectionTitle}>Accesos rápidos</Text>
                <Text style={styles.sectionSubtitle}>
                  Seleccioná una opción para comenzar
                </Text>
              </View>
              <View style={styles.statusDot} />
            </View>

            <View style={styles.actionsGrid}>
              {acciones.map((accion) => (
                <Pressable
                  key={accion.titulo}
                  onPress={accion.onPress}
                  disabled={!accion.disponible}
                  style={({ pressed }) => [
                    styles.actionCard,
                    !accion.disponible && styles.actionDisabled,
                    pressed && styles.actionPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.actionIcon,
                      { backgroundColor: `${accion.color}22` },
                    ]}
                  >
                    <Ionicons
                      name={accion.icono}
                      size={25}
                      color={accion.color}
                    />
                  </View>
                  <View style={styles.actionCopy}>
                    <Text style={styles.actionTitle}>{accion.titulo}</Text>
                    <Text style={styles.actionDescription}>
                      {accion.descripcion}
                    </Text>
                  </View>
                  <Ionicons
                    name={
                      accion.disponible
                        ? "arrow-forward-circle-outline"
                        : "lock-closed-outline"
                    }
                    size={22}
                    color={accion.disponible ? "#F4A261" : "#B38A76"}
                  />
                </Pressable>
              ))}
            </View>
          </>
        )}



        <Text style={styles.version}>Sesión activa · TFI 2026</Text>
      </ScrollView>

      {(esAdministrador || esMetre || esMozo) && (
        <QRScannerModal
          visible={escanerMesaVisible}
          onClose={() => setEscanerMesaVisible(false)}
          onScan={procesarQRMesaEmpleado}
        />
      )}

      {esCliente && (
        <QRScannerModal
          visible={escanerClienteVisible}
          onClose={() => {
            setEscanerClienteVisible(false);
            qrClienteProcesado.current = false;
          }}
          onScan={(data) => void procesarQRCliente(data)}
        />
      )}

      {/* MODAL DE ASIGNACIÓN DE MESAS PARA METRE */}
      {esMetre && (
        <Modal
          visible={mesaParaAsignar !== null}
          transparent
          animationType="fade"
          onRequestClose={() => setMesaParaAsignar(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeading}>
                <Ionicons name="grid-outline" size={22} color="#F4A261" />
                <Text style={styles.modalTitle}>Asignar mesa</Text>
              </View>
              <Text style={styles.modalDescription}>
                Elegí una mesa libre para este cliente.
              </Text>
              <FlatList
                data={mesasLibres}
                keyExtractor={(m) => m.id}
                style={{ maxHeight: 300 }}
                showsVerticalScrollIndicator={false}
                renderItem={({ item: mesa }) => (
                  <Pressable
                    style={({ pressed }) => [
                      styles.mesaOption,
                      pressed && styles.mesaOptionPressed,
                    ]}
                    onPress={() => confirmarAsignacion(mesa)}
                  >
                    <Text style={styles.mesaText}>Mesa {mesa.numero}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color="#F4A261"
                    />
                  </Pressable>
                )}
                ListEmptyComponent={
                  <Text style={styles.modalDescription}>
                    No hay mesas libres.
                  </Text>
                }
              />
              <Pressable
                style={styles.cancelButton}
                onPress={() => setMesaParaAsignar(null)}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 22, paddingBottom: 32, paddingTop: 35 },
  topBar: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 22,
  },
  eyebrow: {
    color: "#F4A261",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },
  greeting: { color: "#FFF7ED", fontSize: 25, fontWeight: "800", marginTop: 5 },
  logoutIcon: {
    alignItems: "center",
    backgroundColor: "rgba(18,5,3,0.3)",
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 14,
    borderWidth: 1,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  profileCard: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.1)",
    borderColor: "rgba(255,255,255,0.16)",
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: "row",
    padding: 16,
  },
  clientProfileCard: { marginBottom: 24 },
  avatar: {
    alignItems: "center",
    backgroundColor: "#D95D39",
    borderColor: "rgba(255,255,255,0.24)",
    borderRadius: 31,
    borderWidth: 2,
    height: 62,
    justifyContent: "center",
    width: 62,
  },
  avatarImage: { borderRadius: 31, height: 62, width: 62 },
  avatarText: { color: "#FFF7ED", fontSize: 22, fontWeight: "800" },
  profileInfo: { flex: 1, marginLeft: 13 },
  profileName: { color: "#FFF7ED", fontSize: 17, fontWeight: "800" },
  rolePill: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
    marginTop: 7,
  },
  roleText: { color: "#F4A261", fontSize: 13, fontWeight: "700" },
  sectionHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 13,
    marginTop: 30,
  },
  sectionTitle: { color: "#FFF7ED", fontSize: 21, fontWeight: "800" },
  sectionSubtitle: { color: "#D9F4E7", fontSize: 13, marginTop: 3 },
  statusDot: {
    backgroundColor: "#9BE7A5",
    borderRadius: 5,
    height: 10,
    width: 10,
  },
  actionsGrid: { gap: 12 },
  profileHistoryAction: { alignItems: "center", gap: 4 },
  profileHistoryButton: {
    alignItems: "center",
    backgroundColor: "rgba(18, 5, 3, 0.72)",
    borderColor: "rgba(255,247,237,0.3)",
    borderRadius: 13,
    borderWidth: 1,
    height: 46,
    justifyContent: "center",
    width: 46,
  },
  profileHistoryLabel: { color: "#FFF7ED", fontSize: 10, fontWeight: "800" },
  clientPrimaryButton: {
    alignItems: "center",
    backgroundColor: "rgba(18,5,3,0.48)",
    borderColor: "rgba(244,162,97,0.55)",
    borderRadius: 24,
    borderWidth: 1.5,
    justifyContent: "center",
    minHeight: 210,
    paddingHorizontal: 26,
    paddingVertical: 24,
  },
  clientPrimaryIcon: {
    alignItems: "center",
    backgroundColor: "rgba(244,162,97,0.14)",
    borderRadius: 25,
    height: 82,
    justifyContent: "center",
    marginBottom: 10,
    width: 82,
  },
  clientPrimaryTitle: {
    color: "#FFF7ED",
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
  },
  clientPrimaryDescription: {
    color: "#D9F4E7",
    fontSize: 15,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 10,
    maxWidth: 280,
    textAlign: "center",
  },
  clientProgressCard: {
    backgroundColor: "rgba(18,5,3,0.42)",
    borderColor: "rgba(255,247,237,0.16)",
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 16,
    padding: 18,
  },
  clientProgressTitle: {
    color: "#FFF7ED",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  clientProgressStep: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    minHeight: 52,
  },
  clientStepMarkerWrap: {
    alignItems: "center",
    alignSelf: "stretch",
    justifyContent: "flex-start",
    paddingTop: 3,
    width: 28,
  },
  clientStepConnector: {
    backgroundColor: "rgba(255,247,237,0.22)",
    height: 31,
    left: 13,
    position: "absolute",
    top: 27,
    width: 2,
  },
  clientStepConnectorComplete: { backgroundColor: "#F4A261" },
  clientStepCopy: { flex: 1, paddingVertical: 5 },
  clientStepEyebrow: {
    color: "#D9F4E7",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  clientStepTitle: {
    color: "rgba(255,247,237,0.58)",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 2,
  },
  clientStepTitleActive: { color: "#FFF7ED", fontSize: 15 },
  clientStepBadge: {
    backgroundColor: "rgba(244,162,97,0.18)",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  clientStepBadgeText: { color: "#F4A261", fontSize: 11, fontWeight: "800" },
  clientProgressMessage: {
    alignItems: "center",
    backgroundColor: "rgba(244,162,97,0.1)",
    borderRadius: 12,
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    padding: 12,
  },
  clientProgressMessageText: {
    color: "#FFF7ED",
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },
  actionCard: {
    alignItems: "center",
    backgroundColor: "rgba(18,5,3,0.3)",
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 17,
    borderWidth: 1,
    flexDirection: "row",
    minHeight: 92,
    padding: 14,
  },
  actionDisabled: { opacity: 0.62 },
  actionPressed: {
    backgroundColor: "rgba(255,255,255,0.16)",
    transform: [{ scale: 0.985 }],
  },
  actionIcon: {
    alignItems: "center",
    borderRadius: 14,
    height: 52,
    justifyContent: "center",
    width: 52,
  },
  actionCopy: { flex: 1, marginHorizontal: 13 },
  actionTitle: { color: "#FFF7ED", fontSize: 16, fontWeight: "800" },
  actionDescription: {
    color: "#D9F4E7",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  infoCard: {
    alignItems: "center",
    backgroundColor: "rgba(244,162,97,0.12)",
    borderColor: "rgba(244,162,97,0.28)",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    marginTop: 24,
    padding: 15,
  },
  infoCopy: { flex: 1, marginLeft: 12 },
  infoTitle: { color: "#FFF7ED", fontSize: 14, fontWeight: "800" },
  infoText: { color: "#D9F4E7", fontSize: 12, lineHeight: 17, marginTop: 3 },
  version: {
    color: "rgba(255,247,237,0.58)",
    fontSize: 11,
    marginTop: 27,
    textAlign: "center",
  },
  /* --- ESTILOS EXCLUSIVOS DUEÑO/SUPERVISOR --- */
  adminMainContainer: { flex: 1, marginTop: 24 },
  shortcutGridDueno: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 24,
    paddingHorizontal: 4,
  },
  shortcutGrid: {
    flexDirection: "row",
    justifyContent: "center",
    marginBottom: 24,
    paddingHorizontal: 4,
    gap: 32,
  },
  shortcutItem: { alignItems: "center", width: 75 },
  shortcutSquare: {
    width: 62,
    height: 62,
    borderRadius: 16,
    backgroundColor: "rgba(26, 8, 5, 0.78)",
    borderWidth: 1.5,
    borderColor: "rgba(244, 162, 97, 0.45)",
    alignItems: "center",
    justifyContent: "center",
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    marginBottom: 8,
  },
  shortcutSquarePressed: { opacity: 0.8, transform: [{ scale: 0.94 }] },
  shortcutLabel: {
    color: "#FFF7ED",
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 14,
  },
  metreSummary: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  metreSummaryCard: {
    alignItems: "center",
    backgroundColor: "rgba(18, 5, 3, 0.42)",
    borderColor: "rgba(255, 255, 255, 0.16)",
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    gap: 12,
    minHeight: 82,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  metreSummaryIcon: {
    alignItems: "center",
    backgroundColor: "rgba(244,162,97,0.12)",
    borderRadius: 12,
    height: 42,
    justifyContent: "center",
    width: 42,
  },
  metreSummaryCount: { color: "#FFF7ED", fontSize: 22, fontWeight: "900" },
  metreSummaryLabel: { color: "#D9F4E7", fontSize: 11, fontWeight: "700", marginTop: 2 },
  pendingListWrapper: {
    flex: 1,
    backgroundColor: "rgba(18, 5, 3, 0.42)",
    borderColor: "rgba(255, 255, 255, 0.16)",
    borderWidth: 1,
    borderRadius: 20,
    padding: 16,
    minHeight: 250,
  },
  pendingHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.12)",
  },
  pendingTitleGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  metreRealtime: {
    alignItems: "center",
    backgroundColor: "rgba(101,182,168,0.12)",
    borderRadius: 12,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  metreRealtimeDot: { backgroundColor: "#65B6A8", borderRadius: 4, height: 8, width: 8 },
  metreRealtimeText: { color: "#BDE8DD", fontSize: 10, fontWeight: "800" },
  pendingSectionTitle: { color: "#FFF7ED", fontSize: 16, fontWeight: "800" },
  badgeCount: {
    backgroundColor: "#D95D39",
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeCountText: { color: "#FFF7ED", fontSize: 12, fontWeight: "800" },
  centerEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 150,
  },
  emptyPendingText: {
    color: "#D9F4E7",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  metreEmptyState: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    minHeight: 220,
    padding: 20,
  },
  metreEmptyTitle: { color: "#FFF7ED", fontSize: 20, fontWeight: "900", marginTop: 12 },
  metreEmptyText: {
    color: "#D9F4E7",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
    textAlign: "center",
  },
  pendingListContent: { gap: 10, paddingBottom: 8 },
  clienteCard: {
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    padding: 12,
    alignItems: "center",
  },
  fotoCli: { borderRadius: 10, height: 74, width: 64 },
  fotoVaciaCli: {
    alignItems: "center",
    backgroundColor: "rgba(18, 5, 3, 0.5)",
    borderRadius: 10,
    height: 74,
    justifyContent: "center",
    width: 64,
  },
  datosCli: { flex: 1, justifyContent: "center", paddingLeft: 12 },
  nombreCli: { color: "#FFF7ED", fontSize: 15, fontWeight: "800" },
  emailCli: { color: "#D9F4E7", fontSize: 11, marginTop: 2 },
  accionesCli: { flexDirection: "row", gap: 8, marginTop: 8 },
  accionBtn: {
    flex: 1,
    alignItems: "center",
    borderRadius: 8,
    minHeight: 32,
    justifyContent: "center",
  },
  btnAceptar: { backgroundColor: "#3B8F58" },
  btnRechazar: { backgroundColor: "#A9473B" },
  accionTexto: { color: "#FFF7ED", fontSize: 11, fontWeight: "700" },
  indicadorCli: { position: "absolute", right: 4, top: 4 },
  /* --- ESTILOS MODAL MESA METRE --- */
  modalBackdrop: {
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.72)",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: "#1A0804",
    borderColor: "#7A3D2C",
    borderRadius: 16,
    borderWidth: 1,
    maxWidth: 440,
    padding: 20,
    width: "100%",
  },
  modalHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: 10,
    marginBottom: 5,
  },
  modalTitle: { color: "#FFF7ED", fontSize: 20, fontWeight: "800" },
  modalDescription: {
    color: "#D9B8A6",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  mesaOption: {
    alignItems: "center",
    backgroundColor: "#2E0C0A",
    borderColor: "#52261E",
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  mesaOptionPressed: { backgroundColor: "#52261E" },
  mesaText: { color: "#FFF7ED", fontSize: 15, fontWeight: "800" },
  cancelButton: {
    alignSelf: "flex-end",
    marginTop: 10,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  cancelText: { color: "#D9B8A6", fontSize: 14, fontWeight: "800" },
});
