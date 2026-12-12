
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";

export default function AuthCallback() {
    const navigate = useNavigate();
    const [message, setMessage] = useState("Verifying your email...");

    useEffect(() => {
        async function verifyEmail() {
            try {
                const url = new URL(window.location.href);
                const code = url.searchParams.get("code");

                if (code) {
                    const { error } = await supabase.auth.exchangeCodeForSession(code);

                    if (error) throw error;
                }

                const { data, error } = await supabase.auth.getSession();

                if (error) throw error;

                if (!data.session) {
                    throw new Error("Verification session not found. Please try registering again.");
                }

                setMessage("Email verified successfully!");

                const { data: profile, error: profileError } = await supabase
                    .from("profiles")
                    .select("role")
                    .eq("id", data.session.user.id)
                    .single();

                if (profileError) throw profileError;

                if (profile.role === "donor") {
                    navigate("/donor/dashboard", { replace: true });
                } else {
                    navigate("/dashboard", { replace: true });
                }
            } catch (error) {
                console.error("Email verification error:", error);
                setMessage(error.message || "Email verification failed.");
            }
        }

        verifyEmail();
    }, [navigate]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="bg-white p-8 rounded-2xl shadow-md text-center max-w-md">
                <h1 className="text-2xl font-bold text-red-700 mb-3">
                    BloodLink
                </h1>

                <p className="text-slate-600">{message}</p>
            </div>
        </div>
    );
}
