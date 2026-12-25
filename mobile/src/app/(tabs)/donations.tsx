

import { Ionicons } from '@expo/vector-icons';
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
    Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

const RED = '#D93644';
const DARK = '#252525';
const MUTED = '#888888';

type Donation = {
    id: string;
    donation_date: string;
    quantity_units: number;
};

export default function DonationsScreen() {
    const [donations, setDonations] = useState<Donation[]>([]);
    const [bloodGroup, setBloodGroup] = useState('Not available');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const loadDonations = useCallback(async () => {
        try {
            setError('');

            const result = await apiFetch('/api/donors/me');

            setDonations(
                Array.isArray(result.donations)
                    ? [...result.donations].sort(
                        (a, b) =>
                            new Date(b.donation_date).getTime() -
                            new Date(a.donation_date).getTime()
                    )
                    : []
            );

            setBloodGroup(
                result.blood_group ||
                result.blood_groups?.name ||
                'Not available'
            );
        } catch (err) {
            console.error('Donation history error:', err);

            setError(
                err instanceof Error
                    ? err.message
                    : 'Could not load your donation history.'
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadDonations();
    }, [loadDonations]);

    const onRefresh = () => {
        setRefreshing(true);
        loadDonations();
    };

    const totalUnits = donations.reduce(
        (total, item) => total + (Number(item.quantity_units) || 0),
        0
    );

    const formatDate = (date: string) => {
        if (!date) return 'Date unavailable';

        const parsedDate = new Date(`${date.slice(0, 10)}T00:00:00`);

        if (Number.isNaN(parsedDate.getTime())) {
            return date;
        }

        return parsedDate.toLocaleDateString('en-GB', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    };

    const DonationCard = ({ item }: { item: Donation }) => (
        <View style={styles.donationCard}>
            <View style={styles.cardTop}>
                <View style={styles.hospitalIcon}>
                    <Ionicons name="water-outline" size={23} color={RED} />
                </View>

                <View style={styles.cardInfo}>
                    <Text style={styles.hospitalName}>
                        Blood Donation
                    </Text>
                    <Text style={styles.donationDate}>
                        {formatDate(item.donation_date)}
                    </Text>
                </View>

                <View style={styles.recordBadge}>
                    <Text style={styles.recordBadgeText}>Recorded</Text>
                </View>
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.cardDetails}>
                <View style={styles.detailItem}>
                    <Ionicons name="water" size={17} color={RED} />
                    <Text style={styles.detailText}>{bloodGroup}</Text>
                </View>

                <View style={styles.detailItem}>
                    <Ionicons name="fitness-outline" size={17} color={RED} />
                    <Text style={styles.detailText}>
                        {item.quantity_units} {Number(item.quantity_units) === 1 ? 'Unit' : 'Units'}
                    </Text>
                </View>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={RED}
                    />
                }
                contentContainerStyle={styles.container}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.heading}>My Donations</Text>
                        <Text style={styles.subtitle}>
                            Your journey of saving lives ❤️
                        </Text>
                    </View>

                    <View style={styles.headerIcon}>
                        <Ionicons name="heart" size={25} color={RED} />
                    </View>
                </View>

                {/* Impact Card */}
                <View style={styles.impactCard}>
                    <Text style={styles.impactLabel}>
                        YOUR DONATION IMPACT
                    </Text>

                    <View style={styles.impactRow}>
                        <View>
                            <Text style={styles.impactNumber}>
                                {totalUnits}
                            </Text>
                            <Text style={styles.impactDescription}>
                                Total Recorded Units
                            </Text>
                        </View>

                        <View style={styles.impactIcon}>
                            <Ionicons name="heart" size={43} color="#FFFFFF" />
                        </View>
                    </View>

                    <View style={styles.impactDivider} />

                    <Text style={styles.impactFooter}>
                        Every donation is a gift of life.
                    </Text>
                </View>

                {/* Summary */}
                <View style={styles.summaryContainer}>
                    <View style={styles.summaryCard}>
                        <Text style={styles.summaryNumber}>
                            {donations.length}
                        </Text>
                        <Text style={styles.summaryLabel}>Total Records</Text>
                    </View>

                    <View style={styles.summaryCard}>
                        <Text style={[styles.summaryNumber, { color: '#278653' }]}>
                            {totalUnits}
                        </Text>
                        <Text style={styles.summaryLabel}>Total Units</Text>
                    </View>

                    <View style={styles.summaryCard}>
                        <Text style={[styles.summaryNumber, { color: RED }]}>
                            {bloodGroup}
                        </Text>
                        <Text style={styles.summaryLabel}>Blood Group</Text>
                    </View>
                </View>

                {/* Donation History */}
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Donation History</Text>
                    <Text style={styles.sectionCaption}>
                        {donations.length} records
                    </Text>
                </View>

                {loading ? (
                    <View style={styles.messageCard}>
                        <ActivityIndicator size="large" color={RED} />
                        <Text style={styles.messageText}>
                            Loading your donation history...
                        </Text>
                    </View>
                ) : error ? (
                    <View style={styles.messageCard}>
                        <Ionicons
                            name="alert-circle-outline"
                            size={35}
                            color={RED}
                        />
                        <Text style={styles.messageTitle}>
                            Could not load donations
                        </Text>
                        <Text style={styles.messageText}>{error}</Text>

                        <Pressable
                            style={styles.retryButton}
                            onPress={() => {
                                setLoading(true);
                                loadDonations();
                            }}
                        >
                            <Text style={styles.retryButtonText}>
                                Try Again
                            </Text>
                        </Pressable>
                    </View>
                ) : donations.length === 0 ? (
                    <View style={styles.messageCard}>
                        <Ionicons
                            name="water-outline"
                            size={40}
                            color={RED}
                        />
                        <Text style={styles.messageTitle}>
                            No donations yet
                        </Text>
                        <Text style={styles.messageText}>
                            Your donation records will appear here once
                            blood bank staff add them to your donor record.
                        </Text>
                    </View>
                ) : (
                    donations.map(item => (
                        <DonationCard key={item.id} item={item} />
                    ))
                )}

                {/* Footer */}
                <View style={styles.footerCard}>
                    <Ionicons name="ribbon-outline" size={28} color={RED} />

                    <View style={{ flex: 1 }}>
                        <Text style={styles.footerTitle}>
                            You're making a difference!
                        </Text>
                        <Text style={styles.footerText}>
                            Thank you for being part of the BloodLink donor community.
                        </Text>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#FFF9F9',
    },
    container: {
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 35,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 23,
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
    impactCard: {
        backgroundColor: RED,
        borderRadius: 23,
        padding: 22,
        marginBottom: 20,
        elevation: 4,
    },
    impactLabel: {
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 1.5,
        color: '#FFE4E6',
    },
    impactRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 12,
    },
    impactNumber: {
        fontSize: 48,
        fontWeight: '900',
        color: '#FFFFFF',
    },
    impactDescription: {
        fontSize: 12,
        color: '#FFE4E6',
    },
    impactIcon: {
        width: 76,
        height: 76,
        borderRadius: 38,
        backgroundColor: '#FFFFFF30',
        alignItems: 'center',
        justifyContent: 'center',
    },
    impactDivider: {
        height: 1,
        backgroundColor: '#FFFFFF45',
        marginVertical: 16,
    },
    impactFooter: {
        fontSize: 12,
        color: '#FFFFFF',
        fontWeight: '600',
    },
    summaryContainer: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 28,
    },
    summaryCard: {
        flex: 1,
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        paddingVertical: 17,
        alignItems: 'center',
        elevation: 2,
    },
    summaryNumber: {
        fontSize: 23,
        fontWeight: '900',
        color: RED,
    },
    summaryLabel: {
        fontSize: 10,
        color: MUTED,
        marginTop: 5,
        fontWeight: '600',
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 14,
    },
    sectionTitle: {
        fontSize: 19,
        fontWeight: '800',
        color: DARK,
    },
    sectionCaption: {
        fontSize: 11,
        color: MUTED,
    },
    donationCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        padding: 16,
        marginBottom: 13,
        elevation: 2,
    },
    cardTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
    },
    hospitalIcon: {
        width: 43,
        height: 43,
        borderRadius: 13,
        backgroundColor: '#FFF0F1',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cardInfo: {
        flex: 1,
    },
    hospitalName: {
        fontSize: 13,
        fontWeight: '800',
        color: DARK,
    },
    donationDate: {
        fontSize: 10,
        color: MUTED,
        marginTop: 5,
    },
    recordBadge: {
        backgroundColor: '#27865315',
        paddingHorizontal: 9,
        paddingVertical: 6,
        borderRadius: 9,
    },
    recordBadgeText: {
        fontSize: 9,
        fontWeight: '800',
        color: '#278653',
    },
    cardDivider: {
        height: 1,
        backgroundColor: '#F2EEEE',
        marginVertical: 14,
    },
    cardDetails: {
        flexDirection: 'row',
        gap: 22,
    },
    detailItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    detailText: {
        fontSize: 11,
        color: DARK,
        fontWeight: '700',
    },
    messageCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 18,
        padding: 25,
        alignItems: 'center',
        marginBottom: 15,
        elevation: 2,
    },
    messageTitle: {
        fontSize: 15,
        fontWeight: '800',
        color: DARK,
        marginTop: 12,
        textAlign: 'center',
    },
    messageText: {
        fontSize: 12,
        color: MUTED,
        lineHeight: 19,
        textAlign: 'center',
        marginTop: 9,
    },
    retryButton: {
        backgroundColor: RED,
        paddingHorizontal: 25,
        paddingVertical: 11,
        borderRadius: 12,
        marginTop: 16,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 12,
    },
    footerCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        backgroundColor: '#FFF0F1',
        padding: 17,
        borderRadius: 17,
        marginTop: 12,
    },
    footerTitle: {
        fontSize: 13,
        fontWeight: '800',
        color: DARK,
        marginBottom: 5,
    },
    footerText: {
        fontSize: 11,
        color: MUTED,
        lineHeight: 17,
    },
});
