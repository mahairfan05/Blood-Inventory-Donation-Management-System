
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

export default function LoginScreen() {
    const { signIn } = useAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = async () => {
        if (!email.trim() || !password) {
            Alert.alert(
                'Missing information',
                'Please enter your email address and password.'
            );
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            Alert.alert('Invalid email', 'Please enter a valid email address.');
            return;
        }

        try {
            setLoading(true);

            await signIn(email.trim(), password);

            router.replace('/(tabs)' as any);
        } catch (error: any) {
            Alert.alert(
                'Login failed',
                error.message || 'Unable to sign in. Please try again.'
            );
        } finally {
            setLoading(false);
        }
    };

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
                        Every drop counts. Every donor matters.
                    </Text>
                </View>

                <View style={styles.card}>
                    <Text style={styles.heading}>Welcome Back!</Text>

                    <Text style={styles.subtitle}>
                        Sign in to your BloodLink donor account.
                    </Text>

                    <Text style={styles.label}>Email address</Text>

                    <TextInput
                        style={styles.input}
                        placeholder="Enter your email"
                        placeholderTextColor="#999"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                    />

                    <Text style={styles.label}>Password</Text>

                    <View style={styles.passwordContainer}>
                        <TextInput
                            style={styles.passwordInput}
                            placeholder="Enter your password"
                            placeholderTextColor="#999"
                            value={password}
                            onChangeText={setPassword}
                            secureTextEntry={!showPassword}
                            autoCapitalize="none"
                            autoCorrect={false}
                        />

                        <Pressable
                            onPress={() => setShowPassword(!showPassword)}
                            style={styles.showPasswordButton}
                        >
                            <Text style={styles.showPasswordText}>
                                {showPassword ? 'Hide' : 'Show'}
                            </Text>
                        </Pressable>
                    </View>

                    <Pressable
                        style={[
                            styles.loginButton,
                            loading && styles.disabled,
                        ]}
                        onPress={handleLogin}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#FFFFFF" />
                        ) : (
                            <Text style={styles.loginButtonText}>
                                Sign In
                            </Text>
                        )}
                    </Pressable>

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>
                            Don't have an account?{' '}
                        </Text>

                        <Link
                            href="/(auth)/register"
                            style={styles.link}
                        >
                            Create Account
                        </Link>
                    </View>

                    <Text style={styles.donorNote}>
                        BloodLink Mobile is exclusively for registered donors.
                    </Text>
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
        justifyContent: 'center',
        padding: 24,
    },
    logoContainer: {
        alignItems: 'center',
        marginBottom: 35,
    },
    logo: {
        fontSize: 55,
    },
    appName: {
        fontSize: 34,
        fontWeight: '800',
        color: '#C62828',
        marginTop: 8,
    },
    tagline: {
        color: '#777',
        fontSize: 13,
        marginTop: 6,
        textAlign: 'center',
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderRadius: 22,
        padding: 25,
        elevation: 4,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: {
            width: 0,
            height: 4,
        },
    },
    heading: {
        fontSize: 27,
        fontWeight: '800',
        color: '#292929',
    },
    subtitle: {
        color: '#777',
        marginTop: 8,
        marginBottom: 15,
        fontSize: 14,
    },
    label: {
        fontWeight: '700',
        color: '#444',
        marginBottom: 9,
        marginTop: 20,
        fontSize: 14,
    },
    input: {
        backgroundColor: '#FAFAFA',
        borderWidth: 1,
        borderColor: '#E5E5E5',
        borderRadius: 12,
        padding: 16,
        fontSize: 15,
        color: '#222',
    },
    passwordContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FAFAFA',
        borderWidth: 1,
        borderColor: '#E5E5E5',
        borderRadius: 12,
    },
    passwordInput: {
        flex: 1,
        padding: 16,
        fontSize: 15,
        color: '#222',
    },
    showPasswordButton: {
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    showPasswordText: {
        color: '#C62828',
        fontWeight: '700',
        fontSize: 13,
    },
    loginButton: {
        backgroundColor: '#C62828',
        borderRadius: 12,
        padding: 17,
        alignItems: 'center',
        marginTop: 30,
    },
    disabled: {
        opacity: 0.6,
    },
    loginButtonText: {
        color: '#FFFFFF',
        fontWeight: '800',
        fontSize: 16,
    },
    footer: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 25,
        flexWrap: 'wrap',
    },
    footerText: {
        color: '#777',
    },
    link: {
        color: '#C62828',
        fontWeight: '800',
    },
    donorNote: {
        color: '#999',
        fontSize: 11,
        textAlign: 'center',
        marginTop: 22,
    },
});
