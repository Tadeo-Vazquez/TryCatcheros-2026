import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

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

    return (
        <Modal
            transparent
            animationType="fade"
            visible={!!config}
            onRequestClose={handleCancel}
        >
            <Pressable style={styles.overlay} onPress={handleCancel}>
                <Pressable style={styles.modalCard} onPress={() => { }} accessibilityRole="alert">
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
        backgroundColor: 'rgba(18, 9, 7, 0.6)',
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    modalCard: {
        backgroundColor: 'rgba(82, 38, 30, 0.92)',
        borderRadius: 22,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.15)',
    },
    modalTitle: {
        color: '#FFF7ED',
        fontSize: 28,
        fontWeight: '800',
        textAlign: 'center',
        marginBottom: 8,
    },
    modalText: {
        color: '#D9F4E7',
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 20,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
    },
    buttonBase: {
        flex: 1,
        minHeight: 48,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 12,
    },
    secondaryButton: {
        backgroundColor: 'transparent',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
    },
    secondaryButtonText: {
        color: '#FFF7ED',
        fontSize: 15,
        fontWeight: '700',
    },
    primaryButton: {
        backgroundColor: '#D95D39',
    },
    fullWidthButton: {
        flex: 1,
    },
    primaryButtonText: {
        color: '#FFF7ED',
        fontSize: 15,
        fontWeight: '700',
    },
});
