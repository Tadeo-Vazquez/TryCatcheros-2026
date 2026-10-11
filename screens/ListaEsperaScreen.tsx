import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { useAuth } from "../lib/context/AuthContext";
import { supabase } from "../lib/supabase";
import { modalService } from "../services/modal";
import {
  notificarPerfiles,
  notificarUsuario,
} from "../src/services/notifications";
import type { AppStackParamList } from "../navigation/types";

type Espera = {
  id: string;
  cliente_id: string;
  estado: string;
  creado_en: string;
  mesa?: { numero?: number | string } | { numero?: number | string }[] | null;
  usuario?: { nombre?: string; apellido?: string; foto_url?: string | null };
};
type Mesa = { id: string; numero: number; disponibilidad: string };

const obtenerNumeroMesa = (mesa: Espera["mesa"]): string | undefined => {
  const relacion = Array.isArray(mesa) ? mesa[0] : mesa;
  return relacion?.numero === undefined
    ? undefined
    : String(relacion.numero).trim().replace(/^0+(?=\d)/, "");
};

const errorModal = (message: string) =>
  modalService.show({
    title: "No se pudo completar la acción",
    message,
    confirmText: "Aceptar",
    showCancel: false,
    onConfirm: () => undefined,
  });

export default function ListaEsperaScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, "ListaEspera">>();
  const { usuario } = useAuth();
  const esMetre = usuario?.perfil?.toLowerCase() === "metre";
  const [esperas, setEsperas] = useState<Espera[]>([]);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [miEspera, setMiEspera] = useState<Espera | null>(null);
  const [escaneando, setEscaneando] = useState(false);
  const [mesaParaAsignar, setMesaParaAsignar] = useState<Espera | null>(null);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const [yaEscaneado, setYaEscaneado] = useState(false);
  const [tipoEscaneo, setTipoEscaneo] = useState<"entrada" | "mesa">("entrada");

  const cargarMetre = useCallback(async () => {
    const [
      { data: esperaData, error: esperaError },
      { data: mesaData, error: mesaError },
    ] = await Promise.all([
      supabase
        .from("lista_espera")
        .select(
          "id, cliente_id, estado, creado_en, usuario:usuarios(nombre, apellido, foto_url)",
        )
        .eq("estado", "pendiente")
        .order("creado_en", { ascending: true }),
      supabase
        .from("mesas")
        .select("id, numero, disponibilidad")
        .eq("disponibilidad", "libre")
        .order("numero", { ascending: true }),
    ]);
    if (esperaError) throw esperaError;
    if (mesaError) throw mesaError;
    setEsperas((esperaData ?? []) as Espera[]);
    setMesas((mesaData ?? []) as Mesa[]);
  }, []);

  const cargarMiEspera = useCallback(async () => {
    if (!usuario?.id) return;
    const { data, error } = await supabase
      .from("lista_espera")
      .select(
        "id, cliente_id, estado, creado_en, mesa:mesas!lista_espera_mesa_id_fkey(numero)",
      )
      .eq("cliente_id", usuario.id)
      .in("estado", ["pendiente", "asignado"])
      .maybeSingle();
    if (error) throw error;
    setMiEspera((data ?? null) as Espera | null);
  }, [usuario]);

  const cargar = useCallback(async () => {
    if (esMetre) await cargarMetre();
    else await cargarMiEspera();
  }, [cargarMetre, cargarMiEspera, esMetre]);

  useFocusEffect(useCallback(() => {
    let activa = true;
    setCargando(true);
    void cargar()
      .catch((error: unknown) => {
        console.error("Error cargando lista de espera:", error);
        errorModal("Revisá la conexión e intentá nuevamente.");
      })
      .finally(() => {
        if (activa) setCargando(false);
      });

    const filtroEspera = esMetre ? undefined : `cliente_id=eq.${usuario?.id}`;
    const canal = supabase
      .channel(`lista_espera_${esMetre ? 'metre' : usuario?.id ?? 'cliente'}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'lista_espera',
        ...(filtroEspera ? { filter: filtroEspera } : {}),
      }, () => void cargar())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'mesas' }, () => void cargar())
      .subscribe();

    return () => {
      activa = false;
      void supabase.removeChannel(canal);
    };
  }, [cargar, esMetre, usuario?.id]));

  const abrirEscaner = useCallback(async () => {
    if (!permission?.granted) {
      const resultado = await requestPermission();
      if (!resultado.granted) {
        errorModal("Se necesita acceso a la cámara para escanear el QR.");
        return;
      }
    }
    setYaEscaneado(false);
    setTipoEscaneo("entrada");
    setEscaneando(true);
  }, [permission?.granted, requestPermission]);

  const abrirEscanerMesa = useCallback(async () => {
    if (!usuario?.id) return;

    const { data, error } = await supabase
      .from("lista_espera")
      .select(
        "id, cliente_id, estado, creado_en, mesa:mesas!lista_espera_mesa_id_fkey(numero)",
      )
      .eq("cliente_id", usuario.id)
      .eq("estado", "asignado")
      .maybeSingle();

    if (error) {
      console.error("Error verificando la mesa asignada:", error);
      errorModal("No se pudo verificar la mesa asignada. Intentá nuevamente.");
      return;
    }

    const esperaActual = (data ?? null) as Espera | null;
    setMiEspera(esperaActual);
    if (obtenerNumeroMesa(esperaActual?.mesa) === undefined) {
      errorModal("Todavía no hay una mesa asignada para vincular.");
      return;
    }
    if (!permission?.granted) {
      const resultado = await requestPermission();
      if (!resultado.granted) {
        errorModal("Se necesita acceso a la cámara para escanear el QR.");
        return;
      }
    }
    setYaEscaneado(false);
    setTipoEscaneo("mesa");
    setEscaneando(true);
  }, [permission?.granted, requestPermission, usuario]);

  useEffect(() => {
    if (cargando || !route.params?.iniciarEscaneoMesa) return;

    const inicioEscaner = setTimeout(() => {
      navigation.setParams({ iniciarEscaneoMesa: undefined });
      void abrirEscanerMesa();
    }, 0);

    return () => clearTimeout(inicioEscaner);
  }, [abrirEscanerMesa, cargando, navigation, route.params?.iniciarEscaneoMesa]);

  const solicitarMesa = async (data: string) => {
    if (yaEscaneado) return;
    setYaEscaneado(true);
    setEscaneando(false);
    if (data !== "trycatcheros:entrada") {
      errorModal("El código no corresponde al ingreso del local.");
      return;
    }
    modalService.show({
      title: "QR de ingreso",
      message: "Elegí si querés solicitar mesa o consultar los resultados de encuestas anteriores.",
      confirmText: "Solicitar mesa",
      cancelText: "Ver encuestas",
      onConfirm: () => void registrarEnEspera(),
      onCancel: () => navigation.navigate("ResultadosEncuestas"),
    });
  };

  const registrarEnEspera = async () => {
    try {
      const { data: existente, error: consultaError } = await supabase
        .from("lista_espera")
        .select("id, estado")
        .eq("cliente_id", usuario?.id)
        .in("estado", ["pendiente", "asignado"])
        .maybeSingle();
      if (consultaError) throw consultaError;
      if (existente) {
        if (existente.estado === "asignado") {
          const { data: asignacion } = await supabase
            .from("lista_espera")
            .select("mesa:mesas!lista_espera_mesa_id_fkey(numero)")
            .eq("id", existente.id)
            .maybeSingle();
          const numeroMesa = obtenerNumeroMesa(
            (asignacion as { mesa?: Espera["mesa"] } | null)?.mesa,
          );
          errorModal(
            `Ya tenés asignada la mesa ${numeroMesa ?? "indicada por el metre"}. No podés vincularte con otra.`,
          );
        } else {
          errorModal("Ya estás en la lista de espera.");
        }
        await cargarMiEspera();
        return;
      }
      const { error } = await supabase
        .from("lista_espera")
        .insert({ cliente_id: usuario?.id, estado: "pendiente" });
      if (error) throw error;
      void notificarPerfiles(["metre"], {
        titulo: "Nuevo cliente en espera",
        mensaje: `${usuario?.nombre ?? "Un cliente"} solicitó una mesa.`,
        datos: { tipo: "lista_espera" },
      }).catch((notificationError: unknown) =>
        console.warn("No se pudo notificar al metre:", notificationError),
      );
      await cargarMiEspera();
    } catch (error: unknown) {
      console.error("Error registrando cliente en espera:", error);
      errorModal("No se pudo registrar la solicitud. Revisá la conexión.");
    }
  };

  const validarMesaEscaneada = (data: string) => {
  if (yaEscaneado) return;
  setYaEscaneado(true);
  setEscaneando(false);

  const contenido = data.replace(/^\uFEFF/, "").trim();

  // Regex adaptada para aceptar "trycatcheros:mesa-numero:1"
  // Permite espacios opcionales (\s*) alrededor de los dos puntos y guiones por si varían
  const coincidencia = contenido.match(
    /^trycatcheros\s*:\s*mesa\s*-\s*numero\s*:\s*(\d+)$/i
  );

  const numeroEscaneado = coincidencia?.[1]
    ?.replace(/^0+(?=\d)/, "")
    .trim();
  const numeroAsignado = obtenerNumeroMesa(miEspera?.mesa);

  if (!numeroEscaneado || numeroEscaneado !== numeroAsignado) {
    errorModal("El QR no corresponde a la mesa que te asignó el metre.");
    return;
  }

  navigation.navigate("Menu", { numeroMesa: numeroEscaneado });
};
  const eliminar = async (espera: Espera) => {
    const { error } = await supabase
      .from("lista_espera")
      .update({ estado: "eliminado" })
      .eq("id", espera.id)
      .eq("estado", "pendiente");
    if (error) {
      errorModal("No se pudo eliminar al cliente.");
      return;
    }
    setEsperas((actuales) => actuales.filter((item) => item.id !== espera.id));
  };

  const asignarMesa = async (mesa: Mesa) => {
    if (!mesaParaAsignar) return;
    try {
      const { error } = await supabase.rpc("asignar_mesa_a_cliente", {
        p_espera_id: mesaParaAsignar.id,
        p_mesa_id: mesa.id,
      });
      if (error) throw error;
      void notificarUsuario(mesaParaAsignar.cliente_id, {
        titulo: `Mesa ${mesa.numero} asignada`,
        mensaje: `El metre te asignó la mesa ${mesa.numero}.`,
        datos: { tipo: "mesa_asignada", mesa: String(mesa.numero) },
      }).catch((notificationError: unknown) =>
        console.warn("No se pudo notificar al cliente:", notificationError),
      );
      setMesaParaAsignar(null);
      await cargarMetre();
    } catch (error: unknown) {
      console.error("Error asignando mesa:", error);
      setMesaParaAsignar(null);
      errorModal(
        "La mesa puede haber sido asignada a otro cliente. Actualizá la lista e intentá con otra.",
      );
      await cargarMetre();
    }
  };

  const recargar = () => {
    setActualizando(true);
    void cargar()
      .catch((error: unknown) => {
        console.error("Error actualizando lista de espera:", error);
        errorModal("No se pudo actualizar. Revisá la conexión.");
      })
      .finally(() => setActualizando(false));
  };

  if (cargando)
    return (
      <View style={styles.loading}>
        <ActivityIndicator color="#F4A261" size="large" />
      </View>
    );

  return (
    <LinearGradient
      colors={["#A35D19", "#5A1F15", "#2E0C0A"]}
      style={styles.container}
    >
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={27} color="#FFF7ED" />
        </Pressable>
        <Text style={styles.title}>
          {esMetre ? "Lista de espera" : "Solicitar mesa"}
        </Text>
        <Pressable
          style={styles.reloadButton}
          onPress={recargar}
          disabled={actualizando}
          accessibilityLabel="Actualizar"
        >
          <Ionicons
            name="reload"
            size={22}
            color={actualizando ? "#B38A76" : "#FFF7ED"}
          />
        </Pressable>
      </View>
      {esMetre ? (
        <FlatList
          data={esperas}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={actualizando}
              onRefresh={recargar}
              tintColor="#F4A261"
            />
          }
          ListEmptyComponent={
            <Text style={styles.empty}>No hay clientes en espera.</Text>
          }
          contentContainerStyle={
            esperas.length ? styles.list : styles.emptyList
          }
          renderItem={({ item }) => (
            <View style={styles.personCard}>
              {item.usuario?.foto_url ? (
                <Image
                  source={{ uri: item.usuario.foto_url }}
                  style={styles.avatar}
                />
              ) : (
                <Ionicons
                  name="person-circle-outline"
                  size={52}
                  color="#F4A261"
                />
              )}
              <View style={styles.personCopy}>
                <Text style={styles.personName}>
                  {item.usuario?.nombre} {item.usuario?.apellido}
                </Text>
                <Text style={styles.personMeta}>Esperando asignación</Text>
              </View>
              <View style={styles.actions}>
                <Pressable
                  style={styles.assignButton}
                  onPress={() => setMesaParaAsignar(item)}
                >
                  <Text style={styles.buttonText}>Asignar mesa</Text>
                </Pressable>
                <Pressable
                  style={styles.removeButton}
                  onPress={() => void eliminar(item)}
                >
                  <Ionicons name="trash-outline" size={19} color="#FFF7ED" />
                </Pressable>
              </View>
            </View>
          )}
        />
      ) : (
        <View style={styles.clientBody}>
          {!miEspera && (
            <>
              <Text style={styles.clientTitle}>Escaneá el QR de entrada</Text>
              <Text style={styles.clientText}>
                El metre verá tu solicitud y te asignará una mesa cuando haya
                disponibilidad.
              </Text>
              <Pressable
                style={styles.scanButton}
                onPress={() => void abrirEscaner()}
              >
                <Ionicons name="qr-code-outline" size={22} color="#FFF7ED" />
                <Text style={styles.buttonText}>Escanear QR de entrada</Text>
              </Pressable>
            </>
          )}
          {miEspera?.estado === "pendiente" && (
            <View style={styles.statusCard}>
              <Ionicons name="time-outline" size={35} color="#F4A261" />
              <Text style={styles.clientTitle}>
                Estás en la lista de espera
              </Text>
              <Text style={styles.clientText}>
                Esperá a que el metre te asigne una mesa.
              </Text>
            </View>
          )}
          {miEspera?.estado === "asignado" && (
            <View style={styles.statusCard}>
              <Ionicons
                name="checkmark-circle-outline"
                size={35}
                color="#9BE7A5"
              />
              <Text style={styles.clientTitle}>
                Tenés asignada la mesa{" "}
                {obtenerNumeroMesa(miEspera.mesa) ?? "indicada por el metre"}
                              
              </Text>
              <Text style={styles.clientText}>
                No podés vincularte con otra mesa.
              </Text>
              <Pressable
                style={[styles.scanButton, styles.scanButtonVertical]}
                onPress={() => void abrirEscanerMesa()}
              >
                <Ionicons name="qr-code-outline" size={72} color="#FFF7ED" />
                <Text style={styles.buttonText}>Escanear QR de mi mesa</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
      <Modal
        visible={escaneando}
        animationType="slide"
        onRequestClose={() => setEscaneando(false)}
      >
        <View style={styles.scanner}>
          {permission?.granted && (
            <CameraView
              style={StyleSheet.absoluteFill}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={({ data }) =>
                void (tipoEscaneo === "entrada"
                  ? solicitarMesa(data)
                  : validarMesaEscaneada(data))
              }
            />
          )}
          <Pressable
            style={styles.cancelScan}
            onPress={() => setEscaneando(false)}
          >
            <Text style={styles.buttonText}>Cancelar</Text>
          </Pressable>
        </View>
      </Modal>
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
            {mesas.map((mesa) => (
              <Pressable
                key={mesa.id}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.mesaOption,
                  pressed && styles.mesaOptionPressed,
                ]}
                onPress={() => void asignarMesa(mesa)}
              >
                <Text style={styles.mesaText}>Mesa {mesa.numero}</Text>
                <Ionicons name="chevron-forward" size={20} color="#F4A261" />
              </Pressable>
            ))}
            {mesas.length === 0 && (
              <Text style={styles.modalDescription}>No hay mesas libres.</Text>
            )}
            <Pressable
              accessibilityRole="button"
              style={styles.cancelButton}
              onPress={() => setMesaParaAsignar(null)}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 22, paddingTop: 55 },
  loading: {
    alignItems: "center",
    backgroundColor: "#2E0C0A",
    flex: 1,
    justifyContent: "center",
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 15,
    marginBottom: 24,
  },
  title: { color: "#FFF7ED", flex: 1, fontSize: 27, fontWeight: "800" },
  reloadButton: {
    alignItems: "center",
    backgroundColor: "rgba(18,5,3,0.3)",
    borderRadius: 14,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  list: { gap: 12, paddingBottom: 30 },
  emptyList: { flex: 1, justifyContent: "center" },
  empty: { color: "#D9F4E7", fontSize: 15, textAlign: "center" },
  personCard: {
    alignItems: "center",
    backgroundColor: "rgba(18,5,3,0.55)",
    borderColor: "rgba(255,255,255,0.14)",
    borderRadius: 15,
    borderWidth: 1,
    flexDirection: "row",
    padding: 13,
  },
  avatar: { borderRadius: 26, height: 52, width: 52 },
  personCopy: { flex: 1, marginLeft: 11 },
  personName: { color: "#FFF7ED", fontSize: 16, fontWeight: "800" },
  personMeta: { color: "#D9F4E7", fontSize: 12, marginTop: 3 },
  actions: { alignItems: "flex-end", gap: 8, marginLeft: 8 },
  assignButton: {
    backgroundColor: "#D95D39",
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  removeButton: {
    alignItems: "center",
    backgroundColor: "#52261E",
    borderRadius: 8,
    height: 34,
    justifyContent: "center",
    width: 38,
  },
  buttonText: { color: "#FFF7ED", fontSize: 14, fontWeight: "800" },
  clientBody: { flex: 1, justifyContent: "center" },
  clientTitle: {
    color: "#FFF7ED",
    fontSize: 23,
    fontWeight: "800",
    textAlign: "center",
  },
  clientText: {
    color: "#D9F4E7",
    fontSize: 16,
    lineHeight: 24,
    marginTop: 9,
    textAlign: "center",
  },
  scanButton: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: "#D95D39",
    borderRadius: 10,
    flexDirection: "row",
    gap: 9,
    marginTop: 25,
    padding: 15,
  },
  scanButtonVertical: { flexDirection: "column" },
  statusCard: {
    alignItems: "center",
    backgroundColor: "rgba(18,5,3,0.55)",
    borderRadius: 17,
    padding: 25,
  },
  placeholder: {
    borderColor: "#885A46",
    borderRadius: 8,
    borderWidth: 1,
    color: "#B38A76",
    fontSize: 13,
    marginTop: 20,
    padding: 12,
  },
  scanner: { backgroundColor: "#000", flex: 1 },
  cancelScan: {
    alignItems: "center",
    backgroundColor: "#D95D39",
    borderRadius: 9,
    bottom: 35,
    left: 22,
    padding: 16,
    position: "absolute",
    right: 22,
  },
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
  modalTitle: {
    color: "#FFF7ED",
    fontSize: 20,
    fontWeight: "800",
  },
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
  mesaOptionPressed: {
    backgroundColor: "#52261E",
  },
  mesaText: {
    color: "#FFF7ED",
    fontSize: 15,
    fontWeight: "800",
  },
  cancelButton: {
    alignSelf: "flex-end",
    marginTop: 10,
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  cancelText: {
    color: "#D9B8A6",
    fontSize: 14,
    fontWeight: "800",
  },
});
