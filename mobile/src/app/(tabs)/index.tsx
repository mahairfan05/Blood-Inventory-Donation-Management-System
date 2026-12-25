
import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  Pressable,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';

const RED = '#D93644';
const DARK = '#252525';
const MUTED = '#888888';

function QuickAction({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable style={styles.actionCard} onPress={onPress}>
      <View style={styles.actionIcon}>
        <Ionicons name={icon} size={23} color={RED} />
      </View>

      <View style={{ flex: 1 }}>
        <Text style={styles.actionTitle}>{title}</Text>
        <Text style={styles.actionSubtitle}>{subtitle}</Text>
      </View>

      <Ionicons name="chevron-forward" size={20} color="#AAAAAA" />
    </Pressable>
  );
}

export default function HomeScreen() {
  const { profile, signOut } = useAuth();

  const donorName = profile?.full_name || 'Donor';

  const [bloodGroup, setBloodGroup] = useState('Loading...');

  useEffect(() => {
    let isMounted = true;

    const fetchDonorProfile = async () => {
      try {
        const data = await apiFetch('/api/donors/me');

        if (isMounted) {
          setBloodGroup(data.blood_group || 'Not provided');
        }
      } catch (error) {
        console.error('Failed to fetch donor profile:', error);

        if (isMounted) {
          setBloodGroup('Unavailable');
        }
      }
    };

    fetchDonorProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOut();
              router.replace('/(auth)/login' as any);
            } catch (error) {
              Alert.alert(
                'Logout failed',
                'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>
              Blood<Text style={{ color: RED }}>Link</Text>
            </Text>
            <Text style={styles.headerSubtitle}>DONOR COMMUNITY</Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              style={styles.notificationButton}
              onPress={() => router.push('/(tabs)/requests' as any)}
            >
              <Ionicons
                name="notifications-outline"
                size={24}
                color={DARK}
              />
              <View style={styles.notificationDot} />
            </Pressable>

            <Pressable
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Ionicons
                name="log-out-outline"
                size={23}
                color={RED}
              />
            </Pressable>
          </View>
        </View>

        {/* Welcome */}
        <View style={styles.welcomeSection}>
          <View>
            <Text style={styles.greeting}>
              Hello, {donorName.split(' ')[0]}! 👋
            </Text>
            <Text style={styles.welcomeText}>
              Every donation makes a difference.
            </Text>
          </View>
        </View>

        {/* Blood Group Card */}
        <View style={styles.bloodCard}>
          <View style={styles.bloodCardTop}>
            <View>
              <Text style={styles.bloodLabel}>YOUR BLOOD GROUP</Text>
              <Text style={styles.bloodGroup}>{bloodGroup}</Text>
              <Text style={styles.bloodDescription}>
                Your blood can help save lives.
              </Text>
            </View>

            <View style={styles.bloodIconCircle}>
              <Ionicons name="water" size={43} color="#FFFFFF" />
            </View>
          </View>

          <View style={styles.bloodCardDivider} />

          <View style={styles.statusRow}>
            <View style={styles.statusIndicator} />
            <Text style={styles.statusText}>
              Donor information preview
            </Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>

        <View style={styles.actionsContainer}>
          <QuickAction
            icon="notifications-outline"
            title="Notifications"
            subtitle="View requests sent to you"
            onPress={() => router.push('/(tabs)/requests' as any)}
          />

          <QuickAction
            icon="heart-outline"
            title="My Donations"
            subtitle="Explore your donation history"
            onPress={() => router.push('/(tabs)/donations' as any)}
          />

          <QuickAction
            icon="person-outline"
            title="My Profile"
            subtitle="View your donor information"
            onPress={() => router.push('/(tabs)/profile' as any)}
          />
        </View>

        {/* Motivation */}
        <View style={styles.motivationCard}>
          <Ionicons name="heart" size={25} color={RED} />

          <View style={{ flex: 1 }}>
            <Text style={styles.motivationTitle}>
              A little kindness saves lives.
            </Text>

            <Text style={styles.motivationText}>
              Your willingness to donate blood can give someone another
              chance at life.
            </Text>
          </View>
        </View>

        <Text style={styles.footer}>
          Together, we make a difference. ❤️
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFF9F9',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 30,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brand: {
    fontSize: 27,
    fontWeight: '900',
    color: DARK,
    letterSpacing: -1,
  },
  headerSubtitle: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 2,
    color: MUTED,
    marginTop: 2,
  },
  notificationButton: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  notificationDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: RED,
  },
  logoutButton: {
    width: 45,
    height: 45,
    borderRadius: 15,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },
  welcomeSection: {
    marginBottom: 20,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '800',
    color: DARK,
  },
  welcomeText: {
    fontSize: 13,
    color: MUTED,
    marginTop: 6,
  },
  bloodCard: {
    backgroundColor: RED,
    borderRadius: 23,
    padding: 22,
    marginBottom: 27,
    elevation: 5,
  },
  bloodCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bloodLabel: {
    color: '#FFE4E6',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  bloodGroup: {
    color: '#FFFFFF',
    fontSize: 53,
    fontWeight: '900',
    marginTop: 4,
  },
  bloodDescription: {
    color: '#FFE4E6',
    fontSize: 12,
    marginTop: 2,
  },
  bloodIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: '#FFFFFF30',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bloodCardDivider: {
    height: 1,
    backgroundColor: '#FFFFFF40',
    marginVertical: 17,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  statusText: {
    color: '#FFFFFF',
    fontSize: 12,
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
  actionsContainer: {
    gap: 11,
    marginBottom: 25,
  },
  actionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 15,
    borderRadius: 16,
    gap: 13,
    elevation: 2,
  },
  actionIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    backgroundColor: '#FFF0F1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: DARK,
  },
  actionSubtitle: {
    fontSize: 11,
    color: MUTED,
    marginTop: 4,
  },
  motivationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFF0F1',
    padding: 17,
    borderRadius: 17,
    gap: 12,
  },
  motivationTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: DARK,
    marginBottom: 5,
  },
  motivationText: {
    fontSize: 11,
    color: '#777777',
    lineHeight: 17,
  },
  footer: {
    textAlign: 'center',
    color: MUTED,
    fontSize: 11,
    marginTop: 22,
  },
});
