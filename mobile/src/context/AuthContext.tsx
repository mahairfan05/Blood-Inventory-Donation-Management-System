import {
    createContext,
    useContext,
    useEffect,
    useState,
    useCallback,
    type ReactNode,
} from 'react';

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { apiFetch } from '@/lib/api';

const PENDING_APPLICATION_KEY = 'pendingDonorApplication';

export type DonorApplication = {
    full_name: string;
    email: string;
    phone: string;
    date_of_birth: string;
    gender: string;
    blood_group: string | null;
    city: string;
    address: string;
    medical_history: string;
    previous_donation_history: 'yes' | 'no';
    previous_donation_details: string | null;
    consent: boolean;
};

type Profile = {
    id: string;
    full_name: string;
    role: 'donor' | 'staff' | 'admin';
};

type RegistrationResult = {
    applicationSubmitted: boolean;
    emailConfirmationRequired: boolean;
};

type AuthContextType = {
    session: Session | null;
    profile: Profile | null;
    role: Profile['role'] | null;
    loading: boolean;
    signIn: (email: string, password: string) => Promise<any>;
    signUp: (
        email: string,
        password: string,
        fullName: string,
        application: DonorApplication
    ) => Promise<RegistrationResult>;
    signOut: () => Promise<void>;
    refreshProfile: () => Promise<Profile | null>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);

    const loadProfile = useCallback(async (userId: string) => {
        const { data, error } = await supabase
            .from('profiles')
            .select('id, full_name, role')
            .eq('id', userId)
            .single();

        if (error) {
            setProfile(null);
            throw error;
        }

        const userProfile = data as Profile;
        setProfile(userProfile);

        return userProfile;
    }, []);

    const refreshProfile = useCallback(async () => {
        const userId = session?.user?.id;

        if (!userId) return null;

        return loadProfile(userId);
    }, [session, loadProfile]);

    // Submit a saved donor application after the donor signs in.
    const submitPendingApplication = useCallback(async (userEmail: string) => {
        const savedApplication = await AsyncStorage.getItem(
            PENDING_APPLICATION_KEY
        );

        if (!savedApplication) return { submitted: false };

        let application: DonorApplication;

        try {
            application = JSON.parse(savedApplication);
        } catch {
            await AsyncStorage.removeItem(PENDING_APPLICATION_KEY);
            throw new Error('The saved donor application could not be read.');
        }

        // Never submit one person's application using another person's account.
        if (application.email.trim().toLowerCase() !== userEmail.trim().toLowerCase()) {
            return { submitted: false, belongsToAnotherAccount: true };
        }

        await apiFetch('/api/donor-requests', {
            method: 'POST',
            body: JSON.stringify(application),
        });

        await AsyncStorage.removeItem(PENDING_APPLICATION_KEY);

        return { submitted: true };
    }, []);

    // Restore an existing session when the app opens.
    useEffect(() => {
        let active = true;

        async function initialize() {
            try {
                const { data, error } = await supabase.auth.getSession();

                if (error) throw error;
                if (!active) return;

                setSession(data.session);

                if (data.session) {
                    await loadProfile(data.session.user.id);
                }
            } catch (error) {
                console.error('Authentication initialization error:', error);
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        }

        initialize();

        const { data: authListener } =
            supabase.auth.onAuthStateChange((_event, newSession) => {
                setSession(newSession);

                if (!newSession) {
                    setProfile(null);
                }
            });

        return () => {
            active = false;
            authListener.subscription.unsubscribe();
        };
    }, [loadProfile]);

    // DONOR-ONLY MOBILE LOGIN
    const signIn = async (email: string, password: string) => {
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
        });

        if (error) throw error;

        try {
            const [verificationResult] = await Promise.all([
                apiFetch('/api/mobile/auth/verify-donor', {
                    method: 'POST',
                }),
                loadProfile(data.user.id),
            ]);

            // If the donor previously registered but had to verify their
            // email first, submit the saved application now.
            let applicationSubmission = {
                submitted: false,
                error: null as string | null,
            };

            try {
                const result = await submitPendingApplication(data.user.email || email);

                applicationSubmission.submitted = result.submitted;
            } catch (submissionError: any) {
                // Keep the saved application so it can be retried.
                applicationSubmission.error =
                    submissionError?.message ||
                    'Your donor application is still waiting to be submitted.';
            }

            return {
                ...verificationResult,
                applicationSubmitted: applicationSubmission.submitted,
                applicationSubmissionError: applicationSubmission.error,
            };
        } catch (error) {
            await supabase.auth.signOut();

            setSession(null);
            setProfile(null);

            throw error;
        }
    };

    // DONOR REGISTRATION
    const signUp = async (
        email: string,
        password: string,
        fullName: string,
        application: DonorApplication
    ): Promise<RegistrationResult> => {
        const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
                data: {
                    full_name: fullName.trim(),
                    account_type: 'donor',
                },
            },
        });

        if (error) throw error;

        // Save the application before attempting submission. This ensures
        // it is not lost if email confirmation is required or the API fails.
        await AsyncStorage.setItem(
            PENDING_APPLICATION_KEY,
            JSON.stringify(application)
        );

        // Supabase may return no session when email confirmation is enabled.
        if (!data.session) {
            return {
                applicationSubmitted: false,
                emailConfirmationRequired: true,
            };
        }

        try {
            await apiFetch('/api/donor-requests', {
                method: 'POST',
                body: JSON.stringify(application),
            });

            await AsyncStorage.removeItem(PENDING_APPLICATION_KEY);

            return {
                applicationSubmitted: true,
                emailConfirmationRequired: false,
            };
        } catch (submissionError) {
            // Keep the application saved. The donor can sign in later
            // and the app will retry the submission.
            console.error('Donor application submission error:', submissionError);

            return {
                applicationSubmitted: false,
                emailConfirmationRequired: false,
            };
        }
    };

    const signOut = async () => {
        const { error } = await supabase.auth.signOut();

        if (error) throw error;

        setSession(null);
        setProfile(null);
    };

    return (
        <AuthContext.Provider
            value={{
                session,
                profile,
                role: profile?.role ?? null,
                loading,
                signIn,
                signUp,
                signOut,
                refreshProfile,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error('useAuth must be used inside AuthProvider');
    }

    return context;
}