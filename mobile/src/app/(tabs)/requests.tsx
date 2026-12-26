
import { useCallback, useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
    ActivityIndicator,
    Alert,
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiFetch } from '@/lib/api';

const RED = '#D93644';
const DARK = '#252525';
const MUTED = '#888888';

type Notification = {
    response_id: string;
    request_id: string;
    response_status: string;
    selected_time_slot: string | null;
    created_at: string;
    patient_name: string;
    blood_group: string;
    units_required: number;
    urgency: string;
    required_date: string;
    hospital: string;
    hospital_city: string;
    diagnosis: string;
    case_description: string;
    time_slots: string[];
};

function formatDate(dateString: string) {
    if (!dateString) return 'Date not specified';

    const date = new Date(dateString);

    if (Number.isNaN(date.getTime())) return dateString;

    return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
}

function getUrgency(urgency: string): 'Emergency' | 'Urgent' | 'Normal' {
    const value = urgency?.toLowerCase();

    if (value === 'emergency') return 'Emergency';
    if (value === 'urgent') return 'Urgent';

    return 'Normal';
}

function UrgencyBadge({ urgency }: { urgency: string }) {
    const normalizedUrgency = getUrgency(urgency);

    const color =
        normalizedUrgency === 'Emergency'
            ? RED
            : normalizedUrgency === 'Urgent'
                ? '#D58A25'
                : '#5688C7';

    return (
        <View style={[styles.urgencyBadge, { backgroundColor: `${color}15` }]}>
            <View style={[styles.urgencyDot, { backgroundColor: color }]} />
            <Text style={[styles.urgencyText, { color }]}>
                {normalizedUrgency}
            </Text>
        </View>
    );
}

function NotificationCard({
    item,
    onAccept,
    onDecline,
}: {
    item: Notification;
    onAccept: (item: Notification) => void;
    onDecline: (item: Notification) => void;
}) {
    const message =
        item.case_description?.trim() ||
        item.diagnosis?.trim() ||
        'A hospital has sent you a blood donation request.';

    return (
        <View style={styles.notificationCard}>
            <View style={styles.cardHeader}>
                <View style={styles.hospitalIcon}>
                    <Ionicons name="business-outline" size={23} color={RED} />
                </View>

                <View style={styles.hospitalInfo}>
                    <Text style={styles.hospitalName}>{item.hospital}</Text>
                    <Text style={styles.notificationDate}>
                        {item.hospital_city || 'Hospital'}
                    </Text>
                </View>

                <UrgencyBadge urgency={item.urgency} />
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.patientRow}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.smallLabel}>REQUEST REFERENCE</Text>
                    <Text style={styles.patientName}>
                        {item.request_id.slice(0, 8).toUpperCase()}
                    </Text>
                </View>

                <View style={styles.bloodGroupBox}>
                    <Ionicons name="water" size={16} color={RED} />
                    <Text style={styles.bloodGroup}>{item.blood_group}</Text>
                </View>
            </View>

            <View style={styles.unitsRow}>
                <Ionicons name="fitness-outline" size={17} color={MUTED} />
                <Text style={styles.unitsText}>
                    Blood required: {item.units_required} {item.units_required === 1 ? 'Unit' : 'Units'}
                </Text>
            </View>

            <View style={styles.unitsRow}>
                <Ionicons name="calendar-outline" size={17} color={MUTED} />
                <Text style={styles.unitsText}>
                    Required date: {formatDate(item.required_date)}
                </Text>
            </View>

            <Text style={styles.message}>{message}</Text>

            {item.time_slots?.length > 0 && (
                <View style={styles.timeSlotInfo}>
                    <Ionicons name="time-outline" size={16} color={RED} />
                    <Text style={styles.timeSlotInfoText}>
                        {item.time_slots.length} available donation time slot(s)
                    </Text>
                </View>
            )}

            <View style={styles.buttonsRow}>
                <Pressable
                    style={styles.declineButton}
                    onPress={() => onDecline(item)}
                >
                    <Ionicons name="close-circle-outline" size={17} color={RED} />
                    <Text style={styles.declineText}>Decline</Text>
                </Pressable>

                <Pressable
                    style={styles.acceptButton}
                    onPress={() => onAccept(item)}
                >
                    <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
                    <Text style={styles.acceptText}>Accept Request</Text>
                </Pressable>
            </View>
        </View>
    );
}

export default function NotificationsScreen() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const [selectedNotification, setSelectedNotification] =
        useState<Notification | null>(null);

    const [currentLocation, setCurrentLocation] = useState('');
    const [selectedTimeSlot, setSelectedTimeSlot] = useState('');

    const fetchNotifications = useCallback(async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setError('');

            const data = await apiFetch('/api/donors/me/notifications');

            if (!Array.isArray(data)) {
                throw new Error('Unexpected notification response from server.');
            }

            setNotifications(data);
        } catch (err: any) {
            setError(err.message || 'Could not load notifications.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchNotifications();
    }, [fetchNotifications]);

    const openAcceptModal = (item: Notification) => {
        setSelectedNotification(item);
        setCurrentLocation('');
        setSelectedTimeSlot('');
    };

    const closeAcceptModal = () => {
        if (submitting) return;

        setSelectedNotification(null);
        setCurrentLocation('');
        setSelectedTimeSlot('');
    };

    const handleAccept = async () => {
        if (!selectedNotification) return;

        if (!currentLocation.trim()) {
            Alert.alert(
                'Location Required',
                'Please enter your current pickup location.'
            );
            return;
        }

        if (
            selectedNotification.time_slots?.length > 0 &&
            !selectedTimeSlot
        ) {
            Alert.alert(
                'Select a Time Slot',
                'Please select one of the available donation time slots.'
            );
            return;
        }

        try {
            setSubmitting(true);

            await apiFetch(
                `/api/donors/me/notifications/${selectedNotification.response_id}/accept`,
                {
                    method: 'POST',
                    body: JSON.stringify({
                        current_location: currentLocation.trim(),
                        selected_time_slot: selectedTimeSlot || null,
                    }),
                }
            );

            setNotifications(previous =>
                previous.filter(
                    item => item.response_id !== selectedNotification.response_id
                )
            );

            setSelectedNotification(null);
            setCurrentLocation('');
            setSelectedTimeSlot('');

            Alert.alert(
                'Request Accepted',
                'Your donation request has been accepted. Your transportation status is now pending.'
            );
        } catch (err: any) {
            Alert.alert(
                'Could Not Accept Request',
                err.message || 'Something went wrong. Please try again.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleDecline = (item: Notification) => {
        Alert.alert(
            'Decline Request',
            'Are you sure you want to decline this donation request?',
            [
                {
                    text: 'Cancel',
                    style: 'cancel',
                },
                {
                    text: 'Decline',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setSubmitting(true);

                            await apiFetch(
                                `/api/donors/me/notifications/${item.response_id}/decline`,
                                {
                                    method: 'POST',
                                    body: JSON.stringify({}),
                                }
                            );

                            setNotifications(previous =>
                                previous.filter(
                                    notification =>
                                        notification.response_id !== item.response_id
                                )
                            );

                            Alert.alert(
                                'Response Recorded',
                                'You have successfully declined this request.'
                            );
                        } catch (err: any) {
                            Alert.alert(
                                'Could Not Decline',
                                err.message || 'Something went wrong. Please try again.'
                            );
                        } finally {
                            setSubmitting(false);
                        }
                    },
                },
            ]
        );
    };

    const pendingCount = notifications.length;

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => fetchNotifications(true)}
                        tintColor={RED}
                    />
                }
                contentContainerStyle={styles.container}
            >
                <View style={styles.header}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.heading}>Notifications</Text>
                        <Text style={styles.subtitle}>
                            Donation requests sent directly to you.
                        </Text>
                    </View>

                    <View style={styles.headerIcon}>
                        <Ionicons name="notifications" size={24} color={RED} />
                        {pendingCount > 0 && <View style={styles.headerDot} />}
                    </View>
                </View>

                <View style={styles.summaryCard}>
                    <View style={styles.summaryIcon}>
                        <Ionicons name="mail-unread-outline" size={25} color={RED} />
                    </View>

                    <View style={{ flex: 1 }}>
                        <Text style={styles.summaryTitle}>
                            {pendingCount === 0
                                ? 'You are all caught up!'
                                : `You have ${pendingCount} pending ${pendingCount === 1 ? 'request' : 'requests'}`}
                        </Text>
                        <Text style={styles.summarySubtitle}>
                            Review your donation notifications below.
                        </Text>
                    </View>
                </View>

                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Your Notifications</Text>
                    <Text style={styles.sectionCaption}>
                        {pendingCount} pending
                    </Text>
                </View>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={RED} />
                        <Text style={styles.emptyText}>
                            Loading your notifications...
                        </Text>
                    </View>
                ) : error ? (
                    <View style={styles.emptyState}>
                        <Ionicons
                            name="cloud-offline-outline"
                            size={42}
                            color="#D5BFC1"
                        />
                        <Text style={styles.emptyTitle}>
                            Could not load notifications
                        </Text>
                        <Text style={styles.emptyText}>{error}</Text>

                        <Pressable
                            style={styles.retryButton}
                            onPress={() => fetchNotifications()}
                        >
                            <Text style={styles.retryText}>Try Again</Text>
                        </Pressable>
                    </View>
                ) : notifications.length > 0 ? (
                    notifications.map(item => (
                        <NotificationCard
                            key={item.response_id}
                            item={item}
                            onAccept={openAcceptModal}
                            onDecline={handleDecline}
                        />
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons
                            name="notifications-off-outline"
                            size={42}
                            color="#D5BFC1"
                        />
                        <Text style={styles.emptyTitle}>
                            No pending notifications
                        </Text>
                        <Text style={styles.emptyText}>
                            New donation requests sent to you by hospital staff will appear here.
                        </Text>

                        <Pressable
                            style={styles.retryButton}
                            onPress={() => fetchNotifications()}
                        >
                            <Text style={styles.retryText}>Refresh</Text>
                        </Pressable>
                    </View>
                )}

                <Text style={styles.footer}>
                    Thank you for being a BloodLink donor. ❤️
                </Text>
            </ScrollView>

            <Modal
                visible={!!selectedNotification}
                transparent
                animationType="slide"
                onRequestClose={closeAcceptModal}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalCard}>
                        <View style={styles.modalHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.modalTitle}>
                                    Accept Donation Request
                                </Text>
                                <Text style={styles.modalSubtitle}>
                                    Provide your pickup details.
                                </Text>
                            </View>

                            <Pressable onPress={closeAcceptModal} disabled={submitting}>
                                <Ionicons name="close-circle" size={27} color={MUTED} />
                            </Pressable>
                        </View>

                        <Text style={styles.inputLabel}>CURRENT PICKUP LOCATION</Text>
                        <TextInput
                            style={styles.locationInput}
                            placeholder="Enter your current address or location"
                            placeholderTextColor="#AAAAAA"
                            value={currentLocation}
                            onChangeText={setCurrentLocation}
                            multiline
                        />

                        {selectedNotification &&
                            (selectedNotification.time_slots?.length ?? 0) > 0 && (
                                <>
                                    <Text style={styles.inputLabel}>
                                        SELECT DONATION TIME
                                    </Text>

                                    <View style={styles.timeSlots}>
                                        {(selectedNotification.time_slots ?? []).map((slot, index) => (
                                            <Pressable
                                                key={`${slot}-${index}`}
                                                onPress={() => setSelectedTimeSlot(slot)}
                                                style={[
                                                    styles.timeSlotButton,
                                                    selectedTimeSlot === slot &&
                                                    styles.selectedTimeSlot,
                                                ]}
                                            >
                                                <Ionicons
                                                    name="time-outline"
                                                    size={16}
                                                    color={selectedTimeSlot === slot ? '#FFFFFF' : RED}
                                                />
                                                <Text
                                                    style={[
                                                        styles.timeSlotText,
                                                        selectedTimeSlot === slot &&
                                                        styles.selectedTimeSlotText,
                                                    ]}
                                                >
                                                    {slot}
                                                </Text>
                                            </Pressable>
                                        ))}
                                    </View>
                                </>
                            )}

                        <View style={styles.modalButtons}>
                            <Pressable
                                style={styles.modalCancelButton}
                                onPress={closeAcceptModal}
                                disabled={submitting}
                            >
                                <Text style={styles.modalCancelText}>Cancel</Text>
                            </Pressable>

                            <Pressable
                                style={[
                                    styles.modalConfirmButton,
                                    submitting && { opacity: 0.7 },
                                ]}
                                onPress={handleAccept}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <ActivityIndicator color="#FFFFFF" />
                                ) : (
                                    <>
                                        <Ionicons
                                            name="checkmark-circle-outline"
                                            size={18}
                                            color="#FFFFFF"
                                        />
                                        <Text style={styles.modalConfirmText}>
                                            Confirm
                                        </Text>
                                    </>
                                )}
                            </Pressable>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#FFF9F9',
    },
    container: {
        paddingHorizontal: 19,
        paddingTop: 17,
        paddingBottom: 35,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 22,
    },
    heading: {
        fontSize: 25,
        fontWeight: '900',
        color: DARK,
    },
    subtitle: {
        fontSize: 12,
        color: MUTED,
        marginTop: 5,
    },
    headerIcon: {
        width: 48,
        height: 48,
        borderRadius: 16,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 2,
    },
    headerDot: {
        position: 'absolute',
        top: 9,
        right: 10,
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: RED,
        borderWidth: 1,
        borderColor: '#FFFFFF',
    },
    summaryCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        backgroundColor: '#FFF0F1',
        borderRadius: 18,
        padding: 16,
        marginBottom: 25,
    },
    summaryIcon: {
        width: 46,
        height: 46,
        borderRadius: 14,
        backgroundColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
    },
    summaryTitle: {
        fontSize: 14,
        fontWeight: '800',
        color: DARK,
    },
    summarySubtitle: {
        fontSize: 11,
        color: MUTED,
        marginTop: 4,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 13,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '800',
        color: DARK,
    },
    sectionCaption: {
        fontSize: 11,
        color: MUTED,
    },
    notificationCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 19,
        padding: 16,
        marginBottom: 14,
        elevation: 2,
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    hospitalIcon: {
        width: 43,
        height: 43,
        borderRadius: 13,
        backgroundColor: '#FFF0F1',
        alignItems: 'center',
        justifyContent: 'center',
    },
    hospitalInfo: {
        flex: 1,
    },
    hospitalName: {
        fontSize: 12,
        fontWeight: '800',
        color: DARK,
    },
    notificationDate: {
        fontSize: 10,
        color: MUTED,
        marginTop: 5,
    },
    urgencyBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: 9,
    },
    urgencyDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    urgencyText: {
        fontSize: 9,
        fontWeight: '800',
    },
    cardDivider: {
        height: 1,
        backgroundColor: '#F2EEEE',
        marginVertical: 14,
    },
    patientRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    smallLabel: {
        fontSize: 9,
        fontWeight: '700',
        color: MUTED,
        letterSpacing: 0.7,
    },
    patientName: {
        fontSize: 14,
        fontWeight: '800',
        color: DARK,
        marginTop: 5,
    },
    bloodGroupBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#FFF0F1',
        borderRadius: 10,
        paddingHorizontal: 11,
        paddingVertical: 8,
    },
    bloodGroup: {
        fontSize: 14,
        fontWeight: '900',
        color: RED,
    },
    unitsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginTop: 12,
    },
    unitsText: {
        fontSize: 11,
        color: MUTED,
        fontWeight: '600',
        flex: 1,
    },
    message: {
        fontSize: 11,
        color: '#777777',
        lineHeight: 17,
        marginTop: 13,
    },
    timeSlotInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        marginTop: 12,
    },
    timeSlotInfoText: {
        fontSize: 11,
        color: RED,
        fontWeight: '700',
    },
    buttonsRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 17,
    },
    declineButton: {
        flex: 0.85,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: '#F0C9CD',
        borderRadius: 12,
        paddingVertical: 12,
    },
    declineText: {
        fontSize: 11,
        fontWeight: '800',
        color: RED,
    },
    acceptButton: {
        flex: 1.4,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: RED,
        borderRadius: 12,
        paddingVertical: 12,
    },
    acceptText: {
        fontSize: 11,
        fontWeight: '800',
        color: '#FFFFFF',
    },
    emptyState: {
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        padding: 35,
        borderRadius: 18,
        marginTop: 5,
    },
    emptyTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: DARK,
        marginTop: 12,
        textAlign: 'center',
    },
    emptyText: {
        fontSize: 11,
        color: MUTED,
        marginTop: 8,
        textAlign: 'center',
        lineHeight: 17,
    },
    loadingContainer: {
        alignItems: 'center',
        padding: 40,
        gap: 12,
    },
    retryButton: {
        backgroundColor: RED,
        paddingHorizontal: 22,
        paddingVertical: 11,
        borderRadius: 11,
        marginTop: 17,
    },
    retryText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 12,
    },
    footer: {
        textAlign: 'center',
        color: MUTED,
        fontSize: 11,
        marginTop: 22,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.45)',
        justifyContent: 'center',
        padding: 20,
    },
    modalCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        padding: 21,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 22,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: DARK,
    },
    modalSubtitle: {
        fontSize: 12,
        color: MUTED,
        marginTop: 5,
    },
    inputLabel: {
        fontSize: 10,
        fontWeight: '800',
        color: DARK,
        letterSpacing: 0.6,
        marginBottom: 9,
        marginTop: 5,
    },
    locationInput: {
        minHeight: 85,
        borderWidth: 1,
        borderColor: '#EADCDD',
        borderRadius: 12,
        padding: 12,
        fontSize: 13,
        color: DARK,
        textAlignVertical: 'top',
        marginBottom: 19,
    },
    timeSlots: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 9,
        marginBottom: 20,
    },
    timeSlotButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: '#F0C9CD',
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    selectedTimeSlot: {
        backgroundColor: RED,
        borderColor: RED,
    },
    timeSlotText: {
        fontSize: 11,
        fontWeight: '700',
        color: DARK,
    },
    selectedTimeSlotText: {
        color: '#FFFFFF',
    },
    modalButtons: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 12,
    },
    modalCancelButton: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#EADCDD',
        borderRadius: 12,
        paddingVertical: 13,
    },
    modalCancelText: {
        fontSize: 12,
        fontWeight: '800',
        color: MUTED,
    },
    modalConfirmButton: {
        flex: 1.3,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 7,
        backgroundColor: RED,
        borderRadius: 12,
        paddingVertical: 13,
    },
    modalConfirmText: {
        fontSize: 12,
        fontWeight: '800',
        color: '#FFFFFF',
    },
});
