import { procesarQR_DNI } from "@/utils/dniUtils";
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from "react";
import { Modal, TouchableOpacity, View, StyleSheet, Text } from "react-native";

interface DniScannerModalProps {
  visible: boolean;
  onScanSuccess: (datos: { nombre: string; apellido: string; dni: string; cuil: string }) => void;
  onClose: () => void;
}

export default function DniScannerModal({ visible, onScanSuccess, onClose }: DniScannerModalProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  if (!visible) return null;

  if (!permission?.granted) {
    return (
      <Modal visible={visible} transparent animationType="slide">
        <View style={styles.permissionContainer}>
          <Text style={styles.text}>Se requiere permiso de cámara para escanear el DNI.</Text>
          <TouchableOpacity style={styles.button} onPress={requestPermission}>
            <Text style={styles.buttonText}>Conceder Permiso</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.button, styles.cancelBtn]} onPress={onClose}>
            <Text style={styles.buttonText}>Cerrar</Text>
          </TouchableOpacity>
        </View>
      </Modal>
    );
  }

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);

    // Usamos el parser robusto que calcula y extrae el CUIL
    const parsed = procesarQR_DNI(data);

    if (parsed && (parsed.dni || parsed.apellido)) {
      onScanSuccess({
        nombre: parsed.nombre || '',
        apellido: parsed.apellido || '',
        dni: parsed.dni || '',
        cuil: parsed.cuil || '',
      });
      onClose();
    } else {
      setScanned(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <CameraView
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{
            barcodeTypes: ['pdf417', 'qr'],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarcodeScanned}
        />
        <View style={styles.overlay}>
          <Text style={styles.guideText}>Enfoca el código de barras del DNI</Text>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <Text style={styles.buttonText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 40 },
  guideText: { color: '#FFF7ED', fontSize: 18, fontWeight: '700', backgroundColor: 'rgba(0,0,0,0.6)', padding: 12, borderRadius: 8 },
  closeButton: { backgroundColor: '#D95D39', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 8 },
  permissionContainer: { flex: 1, backgroundColor: '#104F51', justifyContent: 'center', alignItems: 'center', padding: 20 },
  text: { color: '#FFF7ED', fontSize: 16, textAlign: 'center', marginBottom: 20 },
  button: { backgroundColor: '#D95D39', padding: 12, borderRadius: 8, marginVertical: 6, minWidth: 150, alignItems: 'center' },
  cancelBtn: { backgroundColor: '#52261E' },
  buttonText: { color: '#FFF7ED', fontWeight: '700' },
});