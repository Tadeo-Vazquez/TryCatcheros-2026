import React, { useEffect } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

interface Props {
  visible: boolean;
  onClose: () => void;
  onScan: (data: string) => void;
}

export default function QRScannerModal({ visible, onClose, onScan }: Props) {
  // Nueva forma oficial de pedir permisos en Expo SDK 50+
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    // Si se abre el modal y aún no hay permiso, lo solicitamos automáticamente
    if (visible && permission && !permission.granted) {
      requestPermission();
    }
  }, [visible]);

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <View style={styles.container}>
        
        {!permission ? (
          <Text style={styles.text}>Cargando cámara...</Text>
        ) : !permission.granted ? (
          <View style={styles.permissionContainer}>
            <Text style={styles.text}>Se necesita acceso a la cámara para escanear el DNI.</Text>
            <TouchableOpacity style={styles.closeBtn} onPress={requestPermission}>
              <Text style={styles.closeText}>Otorgar Permiso</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <CameraView
            style={styles.camera}
            facing="back"
            // ¡ESTA ES LA CLAVE! Agregamos "pdf417" que es el formato del DNI Argentino
            barcodeScannerSettings={{ 
              barcodeTypes: ["pdf417", "qr"] 
            }}
            onBarcodeScanned={({ data }) => {
              if (data) {
                onScan(data);
              }
            }}
          />
        )}

        <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
          <Text style={styles.closeText}>Cancelar Escaneo</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', justifyContent: 'center' },
  permissionContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20 },
  camera: { flex: 1, width: '100%' },
  text: { color: 'white', textAlign: 'center', fontSize: 16, marginTop: 50, marginBottom: 20 },
  closeBtn: { backgroundColor: '#D95D39', padding: 16, alignItems: 'center', marginHorizontal: 20, borderRadius: 10, marginTop: 20, marginBottom: 40 },
  closeText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
});