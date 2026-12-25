
import { useCallback, useEffect, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Pressable,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiFetch } from '@/lib/api';

type DonorProfile = {
    full_name: string | null;
    phone: string | null;
    city: string | null;
    permanent_address: string | null;
    occupation: string | null;
};

type FieldName = keyof DonorProfile;

const profileFields: {
    key: FieldName;
    label: string;
    placeholder: string;
    icon: keyof typeof Ionicons.glyphMap;
    multiline?: boolean;
}[] = [
        {
            key: 'full_name',
            label: 'Full Name',
            placeholder: 'Enter your full name',
            icon: 'person-outline',
        },
        {
            key: 'phone',
            label: 'Phone Number',
            placeholder: 'Enter your phone number',
            icon: 'call-outline',
        },
        {
            key: 'city',
            label: 'City',
            placeholder: 'Enter your city',
            icon: 'location-outline',
        },
        {
            key: 'permanent_address',
            label: 'Permanent Address',
            placeholder: 'Enter your permanent address',
            icon: 'home-outline',
            multiline: true,
        },
        {
            key: 'occupation',
            label: 'Occupation',
            placeholder: 'Enter your occupation',
            icon: 'briefcase-outline',
        },
    ];

export default function ProfileScreen() {
    const [profile, setProfile] = useState<DonorProfile>({
        full_name: '',
        phone: '',
        city: '',
        permanent_address: '',
        occupation: '',
    });

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState<FieldName | null>(null);
    const [editing, setEditing] = useState<FieldName | null>(null);

    const fetchProfile = useCallback(async () => {
        try {
            const data = await apiFetch('/api/donors/me');

            setProfile({
                full_name: data.full_name || '',
                phone: data.phone || '',
                city: data.city || '',
                permanent_address: data.permanent_address || '',
                occupation: data.occupation || '',
            });
        } catch (error: any) {
            Alert.alert(
                'Unable to load profile',
                error.message || 'Please try again.'
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchProfile();
    }, [fetchProfile]);

    const updateField = (field: FieldName, value: string) => {
        setProfile(previous => ({
            ...previous,
            [field]: value,
        }));
    };

    const saveField = async (field: FieldName) => {
        if (saving) return;
        if (field === 'full_name' && !(profile.full_name || '').trim()) {
            Alert.alert('Required', 'Full name cannot be empty.');
            return;
        }

        try {
            setSaving(field);

            const result = await apiFetch('/api/donors/me', {
                method: 'PUT',
                body: JSON.stringify({
                    [field]: profile[field],
                }),
            });

            if (result.donor) {
                setProfile(previous => ({
                    ...previous,
                    [field]: result.donor[field] || '',
                }));
            }

            setEditing(null);

            Alert.alert(
                'Success',
                `${profileFields.find(item => item.key === field)?.label} updated successfully.`
            );
        } catch (error: any) {
            Alert.alert(
                'Update failed',
                error.message || 'Could not update your information.'
            );
        } finally {
            setSaving(null);
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#E74C5B" />
                <Text style={styles.loadingText}>Loading your profile...</Text>
            </View>
        );
    }

    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
        >
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <Ionicons name="person" size={38} color="#E74C5B" />
                </View>

                <Text style={styles.title}>My Profile</Text>
                <Text style={styles.subtitle}>
                    Manage your personal information
                </Text>
            </View>

            <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Personal Information</Text>
                <Text style={styles.sectionSubtitle}>
                    Update each detail individually
                </Text>
            </View>

            {profileFields.map(item => {
                const isEditing = editing === item.key;
                const isSaving = saving === item.key;
                const value = profile[item.key] || '';

                return (
                    <View key={item.key} style={styles.fieldCard}>
                        <View style={styles.fieldHeader}>
                            <View style={styles.fieldIcon}>
                                <Ionicons
                                    name={item.icon}
                                    size={20}
                                    color="#E74C5B"
                                />
                            </View>

                            <View style={styles.fieldInfo}>
                                <Text style={styles.fieldLabel}>
                                    {item.label}
                                </Text>
                                <Text style={styles.fieldValue}>
                                    {value.trim() || 'Not provided'}
                                </Text>
                            </View>

                            {!isEditing && (
                                <Pressable
                                    style={styles.editButton}
                                    onPress={() => setEditing(item.key)}
                                >
                                    <Ionicons
                                        name="create-outline"
                                        size={19}
                                        color="#E74C5B"
                                    />
                                    <Text style={styles.editText}>Edit</Text>
                                </Pressable>
                            )}
                        </View>

                        {isEditing && (
                            <View style={styles.editArea}>
                                <TextInput
                                    style={[
                                        styles.input,
                                        item.multiline && styles.multilineInput,
                                    ]}
                                    value={value}
                                    onChangeText={text =>
                                        updateField(item.key, text)
                                    }
                                    placeholder={item.placeholder}
                                    placeholderTextColor="#A0A0A0"
                                    multiline={item.multiline}
                                    textAlignVertical={
                                        item.multiline ? 'top' : 'center'
                                    }
                                    keyboardType={
                                        item.key === 'phone'
                                            ? 'phone-pad'
                                            : 'default'
                                    }
                                    autoCapitalize={
                                        item.key === 'phone'
                                            ? 'none'
                                            : 'words'
                                    }
                                />

                                <View style={styles.buttonRow}>
                                    <Pressable
                                        style={styles.cancelButton}
                                        onPress={() => {
                                            setEditing(null);
                                            fetchProfile();
                                        }}
                                        disabled={!!saving}
                                    >
                                        <Text style={styles.cancelText}>
                                            Cancel
                                        </Text>
                                    </Pressable>

                                    <Pressable
                                        style={[
                                            styles.saveButton,
                                            isSaving && styles.disabledButton,
                                        ]}
                                        onPress={() => saveField(item.key)}
                                        disabled={!!saving}
                                    >
                                        {isSaving ? (
                                            <ActivityIndicator color="#FFFFFF" />
                                        ) : (
                                            <>
                                                <Ionicons
                                                    name="checkmark"
                                                    size={18}
                                                    color="#FFFFFF"
                                                />
                                                <Text style={styles.saveText}>
                                                    Save
                                                </Text>
                                            </>
                                        )}
                                    </Pressable>
                                </View>
                            </View>
                        )}
                    </View>
                );
            })}

            <View style={styles.footer}>
                <Ionicons
                    name="shield-checkmark-outline"
                    size={20}
                    color="#E74C5B"
                />
                <Text style={styles.footerText}>
                    Your personal information is securely linked to your donor account.
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFF8F8',
    },
    content: {
        padding: 20,
        paddingBottom: 40,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#FFF8F8',
    },
    loadingText: {
        marginTop: 12,
        color: '#777',
        fontSize: 14,
    },
    header: {
        alignItems: 'center',
        marginBottom: 30,
        paddingTop: 12,
    },
    avatar: {
        width: 85,
        height: 85,
        borderRadius: 45,
        backgroundColor: '#FFE4E6',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    title: {
        fontSize: 25,
        fontWeight: '800',
        color: '#292929',
    },
    subtitle: {
        fontSize: 14,
        color: '#888',
        marginTop: 5,
    },
    sectionHeader: {
        marginBottom: 15,
    },
    sectionTitle: {
        fontSize: 19,
        fontWeight: '800',
        color: '#292929',
    },
    sectionSubtitle: {
        color: '#888',
        fontSize: 13,
        marginTop: 4,
    },
    fieldCard: {
        backgroundColor: '#FFFFFF',
        borderRadius: 16,
        padding: 16,
        marginBottom: 13,
        borderWidth: 1,
        borderColor: '#F3E7E8',
    },
    fieldHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    fieldIcon: {
        width: 42,
        height: 42,
        borderRadius: 12,
        backgroundColor: '#FFF0F1',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    fieldInfo: {
        flex: 1,
    },
    fieldLabel: {
        fontSize: 13,
        color: '#888',
        marginBottom: 5,
    },
    fieldValue: {
        fontSize: 15,
        fontWeight: '600',
        color: '#292929',
    },
    editButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 7,
    },
    editText: {
        color: '#E74C5B',
        fontWeight: '700',
        marginLeft: 3,
    },
    editArea: {
        marginTop: 15,
    },
    input: {
        minHeight: 48,
        borderWidth: 1,
        borderColor: '#F0C9CD',
        borderRadius: 11,
        paddingHorizontal: 13,
        fontSize: 14,
        color: '#292929',
        backgroundColor: '#FFFBFB',
    },
    multilineInput: {
        minHeight: 85,
        paddingTop: 12,
    },
    buttonRow: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        marginTop: 12,
        gap: 10,
    },
    cancelButton: {
        paddingHorizontal: 17,
        paddingVertical: 11,
        borderRadius: 10,
        backgroundColor: '#F4F4F4',
    },
    cancelText: {
        color: '#666',
        fontWeight: '600',
    },
    saveButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        minWidth: 95,
        paddingHorizontal: 17,
        paddingVertical: 11,
        borderRadius: 10,
        backgroundColor: '#E74C5B',
    },
    disabledButton: {
        opacity: 0.6,
    },
    saveText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFF0F1',
        padding: 15,
        borderRadius: 13,
        marginTop: 12,
        gap: 10,
    },
    footerText: {
        flex: 1,
        color: '#777',
        fontSize: 12,
        lineHeight: 18,
    },
});
