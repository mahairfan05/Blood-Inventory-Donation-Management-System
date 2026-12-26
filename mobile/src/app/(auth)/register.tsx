import { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    Pressable,
    StyleSheet,
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
} from 'react-native';
import { Link, router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const genders = [
    { label: 'Female', value: 'female' },
    { label: 'Male', value: 'male' },
    { label: 'Non-binary', value: 'non_binary' },
    { label: 'Prefer not to say', value: 'prefer_not_to_say' },
];

const donationOptions = [
    { label: 'Yes', value: 'yes' },
    { label: 'No', value: 'no' },
];

export default function RegisterScreen() {
    const { signUp } = useAuth();

    // Account information
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    // Personal information
    const [phone, setPhone] = useState('');
    const [dateOfBirth, setDateOfBirth] = useState('');
    const [gender, setGender] = useState('');
    const [bloodGroup, setBloodGroup] = useState('');

    // Address information
    const [city, setCity] = useState('');
    const [address, setAddress] = useState('');

    // Medical information
    const [medicalHistory, setMedicalHistory] = useState('');
    const [previousDonation, setPreviousDonation] = useState('');
    const [previousDonationDetails, setPreviousDonationDetails] = useState('');

    // Consent
    const [consent, setConsent] = useState(false);

    const [loading, setLoading] = useState(false);

    const handleRegister = async () => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = fullName.trim();
        const cleanPhone = phone.trim();
        const cleanCity = city.trim();
        const cleanAddress = address.trim();
        const cleanMedicalHistory = medicalHistory.trim();
        const cleanPreviousDetails = previousDonationDetails.trim();

        if (
            !cleanName ||
            !cleanEmail ||
            !password ||
            !confirmPassword ||
            !cleanPhone ||
            !dateOfBirth.trim() ||
            !gender ||
            !cleanCity ||
            !cleanAddress ||
            !cleanMedicalHistory ||
            !previousDonation
        ) {
            Alert.alert('Missing information', 'Please complete all required fields.');
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            Alert.alert('Invalid email', 'Please enter a valid email address.');
            return;
        }

        if (cleanEmail.length > 254) {
            Alert.alert('Invalid email', 'Email address is too long.');
            return;
        }

        if (password.length < 6) {
            Alert.alert('Weak password', 'Password must be at least 6 characters.');
            return;
        }

        if (password !== confirmPassword) {
            Alert.alert('Password mismatch', 'Your passwords do not match.');
            return;
        }

        if (
            !/^[+\d()\s.-]{7,30}$/.test(cleanPhone) ||
            cleanPhone.replace(/\D/g, '').length < 7
        ) {
            Alert.alert('Invalid phone number', 'Please enter a valid phone number.');
            return;
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;
        const parsedDate = new Date(`${dateOfBirth}T00:00:00.000Z`);

        if (
            !datePattern.test(dateOfBirth) ||
            Number.isNaN(parsedDate.getTime()) ||
            parsedDate.toISOString().slice(0, 10) !== dateOfBirth ||
            dateOfBirth >= new Date().toISOString().slice(0, 10)
        ) {
            Alert.alert(
                'Invalid date of birth',
                'Enter a valid date in YYYY-MM-DD format that is in the past.'
            );
            return;
        }

        if (cleanName.length < 2 || cleanName.length > 120) {
            Alert.alert('Invalid name', 'Name must contain between 2 and 120 characters.');
            return;
        }

        if (cleanCity.length < 2 || cleanCity.length > 120) {
            Alert.alert('Invalid city', 'Enter a valid city name.');
            return;
        }

        if (cleanAddress.length < 5 || cleanAddress.length > 500) {
            Alert.alert('Invalid address', 'Address must contain between 5 and 500 characters.');
            return;
        }

        if (!['female', 'male', 'non_binary', 'prefer_not_to_say'].includes(gender)) {
            Alert.alert('Invalid gender', 'Please select a valid gender option.');
            return;
        }

        if (bloodGroup && !bloodGroups.includes(bloodGroup)) {
            Alert.alert('Invalid blood group', 'Please select a valid blood group.');
            return;
        }

        if (cleanMedicalHistory.length > 3000) {
            Alert.alert('Medical history too long', 'Maximum 3000 characters allowed.');
            return;
        }

        if (cleanPreviousDetails.length > 1500) {
            Alert.alert('Details too long', 'Maximum 1500 characters allowed.');
            return;
        }

        if (!consent) {
            Alert.alert(
                'Consent required',
                'Please agree to screening and contact before registering.'
            );
            return;
        }

        if (!['yes', 'no'].includes(previousDonation)) {
            Alert.alert(
                'Previous donation',
                'Please select whether you have donated blood before.'
            );
            return;
        }

        try {
            setLoading(true);

            // Build the application using the exact backend field names.
            const donorApplication = {
                full_name: cleanName,
                email: cleanEmail,
                phone: cleanPhone,
                date_of_birth: dateOfBirth.trim(),
                gender,
                blood_group: bloodGroup || null,
                city: cleanCity,
                address: cleanAddress,
                medical_history: cleanMedicalHistory,
                previous_donation_history: previousDonation as 'yes' | 'no',
                previous_donation_details:
                    previousDonation === 'yes' ? cleanPreviousDetails || null : null,
                consent: true,
            };

            const result = await signUp(
                cleanEmail,
                password,
                cleanName,
                donorApplication
            );

            if (result.emailConfirmationRequired) {
                Alert.alert(
                    'Verify your email',
                    'Your donor account has been created. We have saved your application on this device. Please verify your email, then sign in using the same account. Your application will be submitted automatically.',
                    [
                        {
                            text: 'Continue to Sign In',
                            onPress: () => router.replace('/(auth)/login' as any),
                        },
                    ]
                );
            } else if (result.applicationSubmitted) {
                Alert.alert(
                    'Registration successful',
                    'Your donor account and application have been submitted successfully. Your application is now pending staff screening.',
                    [
                        {
                            text: 'Continue',
                            onPress: () => router.replace('/(auth)/login' as any),
                        },
                    ]
                );
            } else {
                Alert.alert(
                    'Account created',
                    'Your account was created, but your donor application could not be submitted yet. Your application has been saved on this device. Please sign in again to retry submission.',
                    [
                        {
                            text: 'Continue to Sign In',
                            onPress: () => router.replace('/(auth)/login' as any),
                        },
                    ]
                );
            }
        } catch (error: any) {
            Alert.alert(
                'Registration failed',
                error.message || 'Unable to create your account.'
            );
        } finally {
            setLoading(false);
        }
    };

    const renderOptions = (
        options: { label: string; value: string }[],
        selected: string,
        onSelect: (value: string) => void
    ) => (
        <View style={styles.optionsContainer}>
            {options.map((option) => (
                <Pressable
                    key={option.value}
                    onPress={() => onSelect(option.value)}
                    style={[
                        styles.option,
                        selected === option.value && styles.selectedOption,
                    ]}
                >
                    <Text
                        style={[
                            styles.optionText,
                            selected === option.value && styles.selectedOptionText,
                        ]}
                    >
                        {option.label}
                    </Text>
                </Pressable>
            ))}
        </View>
    );

    const renderInput = (
        label: string,
        value: string,
        onChangeText: (value: string) => void,
        placeholder: string,
        options: {
            multiline?: boolean;
            keyboardType?: 'default' | 'email-address' | 'phone-pad';
            secureTextEntry?: boolean;
            autoCapitalize?: 'none' | 'sentences' | 'words';
        } = {}
    ) => (
        <>
            <Text style={styles.label}>{label}</Text>
            <TextInput
                style={[
                    styles.input,
                    options.multiline && styles.multilineInput,
                ]}
                placeholder={placeholder}
                placeholderTextColor="#999"
                value={value}
                onChangeText={onChangeText}
                multiline={options.multiline}
                keyboardType={options.keyboardType || 'default'}
                secureTextEntry={options.secureTextEntry}
                autoCapitalize={options.autoCapitalize || 'sentences'}
                autoCorrect={false}
                textAlignVertical={options.multiline ? 'top' : 'center'}
            />
        </>
    );

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.logoContainer}>
                    <Text style={styles.logo}>🩸</Text>
                    <Text style={styles.appName}>BloodLink</Text>
                    <Text style={styles.tagline}>
                        Become a donor. Make a difference.
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.heading}>Create Account</Text>
                    <Text style={styles.subtitle}>
                        Join the BloodLink donor community.
                    </Text>

                    {/* ACCOUNT INFORMATION */}
                    <Text style={styles.sectionTitle}>01. Account Information</Text>

                    {renderInput(
                        'Full name *',
                        fullName,
                        setFullName,
                        'Enter your full name',
                        { autoCapitalize: 'words' }
                    )}

                    {renderInput(
                        'Email address *',
                        email,
                        setEmail,
                        'Enter your email',
                        { keyboardType: 'email-address', autoCapitalize: 'none' }
                    )}

                    {renderInput(
                        'Password *',
                        password,
                        setPassword,
                        'Create a password',
                        { secureTextEntry: true, autoCapitalize: 'none' }
                    )}

                    {renderInput(
                        'Confirm password *',
                        confirmPassword,
                        setConfirmPassword,
                        'Enter your password again',
                        { secureTextEntry: true, autoCapitalize: 'none' }
                    )}

                    {/* PERSONAL INFORMATION */}
                    <Text style={styles.sectionTitle}>02. Personal Information</Text>

                    {renderInput(
                        'Phone number *',
                        phone,
                        setPhone,
                        'e.g. 03001234567',
                        { keyboardType: 'phone-pad' }
                    )}

                    {renderInput(
                        'Date of birth *',
                        dateOfBirth,
                        setDateOfBirth,
                        'YYYY-MM-DD'
                    )}

                    <Text style={styles.label}>Gender *</Text>
                    {renderOptions(genders, gender, setGender)}

                    <Text style={styles.label}>Blood group</Text>
                    <Text style={styles.helper}>
                        Select your blood group if you know it. This is optional.
                    </Text>
                    {renderOptions(
                        bloodGroups.map((group) => ({
                            label: group,
                            value: group,
                        })),
                        bloodGroup,
                        setBloodGroup
                    )}

                    {/* ADDRESS */}
                    <Text style={styles.sectionTitle}>03. Address Information</Text>

                    {renderInput(
                        'City *',
                        city,
                        setCity,
                        'Enter your city'
                    )}

                    {renderInput(
                        'Complete address *',
                        address,
                        setAddress,
                        'House number, street, area, etc.',
                        { multiline: true }
                    )}

                    {/* MEDICAL INFORMATION */}
                    <Text style={styles.sectionTitle}>04. Medical Information</Text>

                    {renderInput(
                        'Medical history *',
                        medicalHistory,
                        setMedicalHistory,
                        'Mention any medical conditions, allergies, or medications. If none, write None.',
                        { multiline: true }
                    )}

                    <Text style={styles.label}>
                        Have you donated blood before? *
                    </Text>
                    {renderOptions(
                        donationOptions,
                        previousDonation,
                        setPreviousDonation
                    )}

                    {previousDonation === 'yes' && (
                        <>
                            {renderInput(
                                'Previous donation details',
                                previousDonationDetails,
                                setPreviousDonationDetails,
                                'When and where did you donate? (Optional)',
                                { multiline: true }
                            )}
                        </>
                    )}

                    {/* CONSENT */}
                    <Text style={styles.sectionTitle}>05. Consent</Text>

                    <Pressable
                        style={styles.consentRow}
                        onPress={() => setConsent(!consent)}
                    >
                        <View style={[styles.checkbox, consent && styles.checkedBox]}>
                            {consent && <Text style={styles.checkmark}>✓</Text>}
                        </View>

                        <Text style={styles.consentText}>
                            I agree to provide accurate information and consent to
                            donor screening and being contacted by BloodLink
                            regarding my donation application. *
                        </Text>
                    </Pressable>

                    <Text style={styles.requiredNote}>* Required fields</Text>

                    <Pressable
                        style={[
                            styles.registerButton,
                            loading && styles.disabled,
                        ]}
                        onPress={handleRegister}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.registerButtonText}>
                                Create Account
                            </Text>
                        )}
                    </Pressable>

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>
                            Already have an account?{' '}
                        </Text>
                        <Link href="/(auth)/login" style={styles.link}>
                            Sign In
                        </Link>
                    </View>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFF5F5',
    },
    content: {
        flexGrow: 1,
        padding: 20,
        paddingTop: 35,
        paddingBottom: 45,
    },
    logoContainer: {
        alignItems: 'center',
        marginBottom: 25,
    },
    logo: {
        fontSize: 48,
    },
    appName: {
        fontSize: 32,
        fontWeight: '800',
        color: '#C62828',
        marginTop: 8,
    },
    tagline: {
        color: '#777',
        fontSize: 14,
        marginTop: 5,
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        padding: 22,
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
    },
    heading: {
        fontSize: 26,
        fontWeight: '800',
        color: '#292929',
    },
    subtitle: {
        color: '#777',
        marginTop: 7,
        marginBottom: 10,
        fontSize: 14,
    },
    sectionTitle: {
        fontSize: 17,
        fontWeight: '800',
        color: '#C62828',
        marginTop: 28,
        marginBottom: 5,
        paddingBottom: 10,
        borderBottomWidth: 1,
        borderBottomColor: '#F3DADA',
    },
    label: {
        fontWeight: '700',
        color: '#444',
        marginBottom: 9,
        marginTop: 17,
        fontSize: 14,
    },
    helper: {
        fontSize: 12,
        color: '#888',
        marginBottom: 9,
    },
    input: {
        backgroundColor: '#FAFAFA',
        borderWidth: 1,
        borderColor: '#E5E5E5',
        borderRadius: 12,
        padding: 15,
        fontSize: 15,
        color: '#222',
    },
    multilineInput: {
        minHeight: 100,
        paddingTop: 14,
    },
    optionsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 9,
    },
    option: {
        borderWidth: 1,
        borderColor: '#E5CACA',
        backgroundColor: '#FFF9F9',
        paddingVertical: 11,
        paddingHorizontal: 15,
        borderRadius: 10,
        marginBottom: 3,
    },
    selectedOption: {
        backgroundColor: '#C62828',
        borderColor: '#C62828',
    },
    optionText: {
        color: '#555',
        fontWeight: '600',
        fontSize: 13,
    },
    selectedOptionText: {
        color: '#FFFFFF',
    },
    consentRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginTop: 18,
    },
    checkbox: {
        width: 23,
        height: 23,
        borderWidth: 1.5,
        borderColor: '#C62828',
        borderRadius: 6,
        marginRight: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkedBox: {
        backgroundColor: '#C62828',
    },
    checkmark: {
        color: '#FFFFFF',
        fontWeight: '900',
        fontSize: 15,
    },
    consentText: {
        flex: 1,
        color: '#555',
        fontSize: 13,
        lineHeight: 20,
    },
    requiredNote: {
        color: '#888',
        fontSize: 12,
        marginTop: 15,
    },
    registerButton: {
        backgroundColor: '#C62828',
        borderRadius: 12,
        padding: 17,
        alignItems: 'center',
        marginTop: 25,
    },
    disabled: {
        opacity: 0.6,
    },
    registerButtonText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 16,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 24,
        flexWrap: 'wrap',
    },
    footerText: {
        color: '#777',
    },
    link: {
        color: '#C62828',
        fontWeight: '800',
    },
});