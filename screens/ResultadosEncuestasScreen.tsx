import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { supabase } from '../lib/supabase';
import { modalService } from '../services/modal';
import type { AppStackParamList } from '../navigation/types';

type TipoGrafico = 'barras' | 'circular' | 'lineal';
type Respuesta = {
  calificacion: number;
  calificacion_comida: number;
  calificacion_atencion: number;
  calificacion_ambiente: number;
  recomendacion: number;
  creada_en: string;
};

const opciones: { tipo: TipoGrafico; titulo: string; detalle: string; icono: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { tipo: 'barras', titulo: 'Calificaciones', detalle: 'Distribución de satisfacción', icono: 'bar-chart-outline' },
  { tipo: 'circular', titulo: 'Opiniones', detalle: 'Proporción de cada puntaje', icono: 'pie-chart-outline' },
  { tipo: 'lineal', titulo: 'Evolución', detalle: 'Promedio de satisfacción por día', icono: 'trending-up-outline' },
];

const colores = ['#D95D39', '#E9C46A', '#65B6A8', '#7D9DCE', '#A5C66B'];

export default function ResultadosEncuestasScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<AppStackParamList, 'ResultadosEncuestas'>>();
  const tipoGrafico = route.params?.tipoGrafico;
  const [respuestas, setRespuestas] = useState<Respuesta[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let activo = true;
    void supabase.rpc('obtener_resultados_encuesta').then(({ data, error }) => {
      if (!activo) return;
      if (error) {
        console.error('No se pudieron cargar los resultados de encuestas:', error);
        modalService.show({ title: 'No se pudieron cargar los resultados', message: 'Revisá la conexión e intentá nuevamente.', confirmText: 'Aceptar', showCancel: false });
      } else {
        setRespuestas((data ?? []) as Respuesta[]);
      }
      setCargando(false);
    });
    return () => { activo = false; };
  }, []);

  const conteos = useMemo(() => [1, 2, 3, 4, 5].map((puntaje) => ({
    puntaje,
    cantidad: respuestas.filter((respuesta) => respuesta.calificacion === puntaje).length,
  })), [respuestas]);
  const total = respuestas.length;
  const maximo = Math.max(1, ...conteos.map((item) => item.cantidad));
  const evolucion = useMemo(() => {
    const porDia = new Map<string, number[]>();
    respuestas.forEach((respuesta) => {
      const dia = respuesta.creada_en.slice(0, 10);
      const valores = porDia.get(dia) ?? [];
      valores.push(respuesta.calificacion);
      porDia.set(dia, valores);
    });
    return [...porDia.entries()].map(([dia, valores]) => ({
      dia,
      promedio: valores.reduce((suma, valor) => suma + valor, 0) / valores.length,
    }));
  }, [respuestas]);

  const tituloGrafico = opciones.find((opcion) => opcion.tipo === tipoGrafico)?.titulo;
  const ancho = 320;
  const alto = 220;
  const puntos = evolucion.map((item, indice) => {
    const x = evolucion.length === 1 ? ancho / 2 : 30 + indice * (ancho - 60) / (evolucion.length - 1);
    const y = 20 + (5 - item.promedio) * (alto - 50) / 4;
    return { ...item, x, y };
  });

  const volver = () => {
    if (tipoGrafico) navigation.goBack();
    else navigation.goBack();
  };

  return (
    <LinearGradient colors={['#A64B29', '#1A0804']} style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={volver} style={styles.backButton} accessibilityRole="button" accessibilityLabel="Volver">
          <Ionicons name="arrow-back" size={24} color="#FFF7ED" />
        </Pressable>
        <View style={styles.heading}>
          <Text style={styles.title}>{tituloGrafico ?? 'Resultados de encuestas'}</Text>
          <Text style={styles.subtitle}>{total} respuestas registradas</Text>
        </View>
      </View>
      {cargando ? (
        <View style={styles.center}><ActivityIndicator size="large" color="#F4A261" /></View>
      ) : !total ? (
        <View style={styles.empty}>
          <Ionicons name="stats-chart-outline" size={48} color="#E9C46A" />
          <Text style={styles.emptyText}>Todavía no hay encuestas respondidas.</Text>
        </View>
      ) : !tipoGrafico ? (
        <ScrollView style={styles.optionsScroll} contentContainerStyle={styles.options}>
          {opciones.map((opcion) => (
            <Pressable
              key={opcion.tipo}
              accessibilityRole="button"
              style={styles.option}
              onPress={() => navigation.push('ResultadosEncuestas', { tipoGrafico: opcion.tipo })}
            >
              <View style={styles.optionIcon}><Ionicons name={opcion.icono} size={30} color="#FFF7ED" /></View>
              <View style={styles.optionCopy}>
                <Text style={styles.optionTitle}>{opcion.titulo}</Text>
                <Text style={styles.optionDetail}>{opcion.detalle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#E9C46A" />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.chartContent}>
          {tipoGrafico === 'barras' && (
            <View style={styles.chartPanel}>
              <Text style={styles.chartTitle}>Satisfacción general</Text>
              {conteos.map((item, indice) => (
                <View key={item.puntaje} style={styles.barRow}>
                  <Text style={styles.barLabel}>{item.puntaje} ★</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { backgroundColor: colores[indice], width: `${item.cantidad / maximo * 100}%` }]} />
                  </View>
                  <Text style={styles.barCount}>{item.cantidad}</Text>
                </View>
              ))}
            </View>
          )}
          {tipoGrafico === 'circular' && (
            <View style={styles.chartPanel}>
              <Text style={styles.chartTitle}>Proporción de calificaciones</Text>
              <View style={styles.pieWrap}>
                <Svg width={230} height={230} viewBox="0 0 230 230">
                  <G rotation="-90" origin="115, 115">
                    {(() => {
                      const radio = 78;
                      const circunferencia = 2 * Math.PI * radio;
                      let desplazamiento = 0;
                      return conteos.map((item, indice) => {
                        const longitud = total ? circunferencia * item.cantidad / total : 0;
                        const offset = desplazamiento;
                        desplazamiento += longitud;
                        return <Circle key={item.puntaje} cx={115} cy={115} r={radio} fill="none" stroke={colores[indice]} strokeWidth={28} strokeDasharray={`${longitud} ${circunferencia - longitud}`} strokeDashoffset={-offset} />;
                      });
                    })()}
                  </G>
                  <SvgText x="115" y="111" fill="#FFF7ED" fontSize="24" fontWeight="bold" textAnchor="middle">{total}</SvgText>
                  <SvgText x="115" y="134" fill="#E0C9B8" fontSize="12" textAnchor="middle">respuestas</SvgText>
                </Svg>
              </View>
              {conteos.map((item, indice) => (
                <View key={item.puntaje} style={styles.legendRow}>
                  <View style={[styles.legendDot, { backgroundColor: colores[indice] }]} />
                  <Text style={styles.legendLabel}>{item.puntaje} estrellas</Text>
                  <Text style={styles.legendValue}>{total ? Math.round(item.cantidad / total * 100) : 0}%</Text>
                </View>
              ))}
            </View>
          )}
          {tipoGrafico === 'lineal' && (
            <View style={styles.chartPanel}>
              <Text style={styles.chartTitle}>Promedio general por día</Text>
              <Svg width="100%" height={alto} viewBox={`0 0 ${ancho} ${alto}`}>
                {[1, 2, 3, 4, 5].map((valor) => {
                  const y = 20 + (5 - valor) * (alto - 50) / 4;
                  return <G key={valor}>
                    <Line x1={28} y1={y} x2={ancho - 16} y2={y} stroke="rgba(255,247,237,0.18)" strokeWidth={1} />
                    <SvgText x={14} y={y + 4} fill="#E0C9B8" fontSize={10} textAnchor="middle">{valor}</SvgText>
                  </G>;
                })}
                <Polyline points={puntos.map((punto) => `${punto.x},${punto.y}`).join(' ')} fill="none" stroke="#E9C46A" strokeWidth={4} />
                {puntos.map((punto) => <Circle key={punto.dia} cx={punto.x} cy={punto.y} r={5} fill="#65B6A8" />)}
              </Svg>
              {evolucion.slice(-7).map((item) => (
                <View key={item.dia} style={styles.legendRow}>
                  <Text style={styles.legendLabel}>{item.dia}</Text>
                  <Text style={styles.legendValue}>{item.promedio.toFixed(1)} / 5</Text>
                </View>
              ))}
            </View>
          )}
          {opciones.filter((opcion) => opcion.tipo !== tipoGrafico).map((opcion) => (
            <Pressable key={opcion.tipo} style={styles.otherChartButton} onPress={() => navigation.push('ResultadosEncuestas', { tipoGrafico: opcion.tipo })}>
              <Ionicons name={opcion.icono} size={18} color="#FFF7ED" />
              <Text style={styles.actionText}>Ver {opcion.titulo.toLowerCase()}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 18, paddingTop: 52, paddingBottom: 18 },
  backButton: { alignItems: 'center', height: 42, justifyContent: 'center', width: 32 },
  heading: { flex: 1 },
  title: { color: '#FFF7ED', fontSize: 21, fontWeight: '800' },
  subtitle: { color: '#E0C9B8', fontSize: 12, marginTop: 3 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  empty: { alignItems: 'center', flex: 1, gap: 12, justifyContent: 'center', padding: 24 },
  emptyText: { color: '#FFF7ED', fontSize: 15, textAlign: 'center' },
  optionsScroll: { flex: 1 },
  options: { flexGrow: 1, gap: 12, padding: 16 },
  option: { alignItems: 'center', backgroundColor: 'rgba(18,5,3,0.7)', borderColor: 'rgba(255,255,255,0.16)', borderRadius: 10, borderWidth: 1, flex: 1, flexDirection: 'row', gap: 16, minHeight: 78, padding: 20 },
  optionIcon: { alignItems: 'center', backgroundColor: '#397A78', borderRadius: 10, height: 56, justifyContent: 'center', width: 56 },
  optionCopy: { flex: 1 },
  optionTitle: { color: '#FFF7ED', fontSize: 19, fontWeight: '800' },
  optionDetail: { color: '#E0C9B8', fontSize: 14, marginTop: 5 },
  chartContent: { gap: 12, padding: 16, paddingBottom: 28 },
  chartPanel: { backgroundColor: 'rgba(18,5,3,0.72)', borderColor: 'rgba(255,255,255,0.16)', borderRadius: 10, borderWidth: 1, padding: 16 },
  chartTitle: { color: '#FFF7ED', fontSize: 16, fontWeight: '800', marginBottom: 18 },
  barRow: { alignItems: 'center', flexDirection: 'row', gap: 10, marginBottom: 14 },
  barLabel: { color: '#E9C46A', fontSize: 12, fontWeight: '800', width: 38 },
  barTrack: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 5, flex: 1, height: 18, overflow: 'hidden' },
  barFill: { borderRadius: 5, height: '100%' },
  barCount: { color: '#FFF7ED', fontSize: 12, textAlign: 'right', width: 28 },
  pieWrap: { alignItems: 'center', marginBottom: 12 },
  legendRow: { alignItems: 'center', flexDirection: 'row', gap: 9, paddingVertical: 7 },
  legendDot: { borderRadius: 5, height: 10, width: 10 },
  legendLabel: { color: '#E0C9B8', flex: 1, fontSize: 13 },
  legendValue: { color: '#FFF7ED', fontSize: 13, fontWeight: '800' },
  otherChartButton: { alignItems: 'center', backgroundColor: '#397A78', borderRadius: 8, flexDirection: 'row', gap: 8, justifyContent: 'center', minHeight: 44 },
  actionText: { color: '#FFF7ED', fontSize: 13, fontWeight: '800' },
});