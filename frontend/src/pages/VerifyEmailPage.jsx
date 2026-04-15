import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function VerifyEmailPage() {
    const { uid, token } = useParams();
    const navigate = useNavigate();
    const { refreshAuth, setIsNewSignup } = useAuth();
    const [status, setStatus] = useState("verifying");
    const [message, setMessage] = useState("");

    useEffect(() => {
        const verify = async () => {
            try {
                const res = await fetch(`/api/verify-email/${uid}/${token}/`);
                const text = await res.text();
                console.log("Raw response:", text);
                const data = JSON.parse(text);
                console.log("DATA:", data)
                if (res.ok) {
                    setStatus("success");
                    setMessage(data.message);

                    // Backend auto-logged us in, refresh auth context
                    setIsNewSignup(true);
                    await refreshAuth();

                    // Redirect based on account type
                    setTimeout(() => {
                        if (data.is_business) {
                            navigate("/businessform");
                        } else {
                            navigate("/survey");
                        }
                    }, 2000);
                } else {
                    setStatus("error");
                    setMessage(data.error);
                }
            } catch {
                setStatus("error");
                setMessage("Something went wrong. Please try again.");
            }
        };
        verify();
    }, [uid, token]);

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-900">
            <div className="bg-gray-800 rounded-lg p-8 w-full max-w-md text-center">
                {status === "verifying" && (
                    <p className="text-yellow-400 text-lg">Verifying your email...</p>
                )}
                {status === "success" && (
                    <>
                        <p className="text-green-400 text-xl font-bold mb-2">✓ Email Verified!</p>
                        <p className="text-gray-300">{message}</p>
                        <p className="text-gray-400 text-sm mt-2">Setting up your account...</p>
                    </>
                )}
                {status === "error" && (
                    <>
                        <p className="text-red-400 text-xl font-bold mb-2">Verification Failed</p>
                        <p className="text-gray-300">{message}</p>
                        <button
                            onClick={() => navigate("/login")}
                            className="mt-4 px-4 py-2 bg-yellow-400 text-gray-900 rounded font-medium hover:bg-yellow-500"
                        >
                            Go to Login
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
export default VerifyEmailPage;