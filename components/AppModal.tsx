import { useEffect, useState } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ConfettiCannon from 'react-native-confetti-cannon';

import { modalService, type ModalConfig } from '@/services/modal';

export default function AppModal() {
    const [config, setConfig] = useState<ModalConfig | null>(null);

    useEffect(() => {
        const unsubscribe = modalService.subscribe(setConfig);
        return unsubscribe;
    }, []);

    if (!config) {
        return null;
    }

    const handleConfirm = () => {
        config.onConfirm?.();
        modalService.hide();
    };

    const handleCancel = () => {
        config.onCancel?.();
        modalService.hide();
    };

    const showCancel = config.showCancel ?? true;
    const anchoPantalla = Dimensions.get('window').width;

    return (
        <Modal
            transparent
            animationType="fade"
            visible={!!config}
            onRequestClose={config.dismissOnBackdropPress === false ? undefined : handleCancel}
        >
            <Pressable
                style={styles.overlay}
                onPress={config.dismissOnBackdropPress === false ? undefined : handleCancel}
            >
                {config.showConfetti && (
                    <ConfettiCannon count={180} origin={{ x: anchoPantalla / 2, y: 0 }} fadeOut />
                )}
                <Pressable style={styles.modalCard} onPress={() => { }} accessibilityRole="alert">
                    <View style={styles.iconBox}>
                        <Ionicons name="information-circle-outline" size={30} color="#E59E55" />
                    </View>
                    <Text style={styles.modalTitle}>{config.title}</Text>
                    <Text style={styles.modalText}>{config.message}</Text>

                    <View style={styles.modalActions}>
                        {showCancel && (
                            <Pressable
                                style={[styles.secondaryButton, styles.buttonBase]}
                                onPress={handleCancel}
                            >
                                <Text style={styles.secondaryButtonText}>{config.cancelText ?? 'Cancelar'}</Text>
                            </Pressable>
                        )}

                        <Pressable
                            style={[
                                styles.primaryButton,
                                styles.buttonBase,
                                showCancel ? null : styles.fullWidthButton,
                            ]}
                            onPress={handleConfirm}
                        >
                            <Text style={styles.primaryButtonText}>{config.confirmText ?? 'Aceptar'}</Text>
                        </Pressable>
                    </View>
                </Pressable>
            </Pressable>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.75)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalCard: {
        alignItems: 'center',
        backgroundColor: '#160806',
        borderRadius: 14,
        maxWidth: 300,
        padding: 18,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.12)',
        width: '100%',
    },
    iconBox: {
        alignItems: 'center',
        backgroundColor: '#2E0C0A',
        borderRadius: 24,
        height: 48,
        justifyContent: 'center',
        marginBottom: 10,
        width: 48,
    },
    modalTitle: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 6,
    },
    modalText: {
        color: '#E0C9B8',
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 18,
        marginBottom: 14,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 8,
        width: '100%',
    },
    buttonBase: {
        flex: 1,
        minHeight: 42,
        borderRadius: 6,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 10,
    },
    secondaryButton: {
        backgroundColor: '#2E0C0A',
        borderWidth: 1,
        borderColor: '#885A46',
    },
    secondaryButtonText: {
        color: '#E0C9B8',
        fontSize: 13,
        fontWeight: 'bold',
    },
    primaryButton: {
        backgroundColor: '#E59E55',
    },
    fullWidthButton: {
        flex: 1,
    },
    primaryButtonText: {
        color: '#160806',
        fontSize: 13,
        fontWeight: 'bold',
    },
});
