import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { confirmPasswordReset } from "../components/api";
import { Link } from "react-router-dom";
import { signupValidation } from "../customFunctions/validation.jsx";


function PasswordResetConfirmPage() {
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [message, setMessage] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [isError, setIsError] = useState(false);

    const { uid, token } = useParams();
    const navigate = useNavigate();

    useEffect(() => {
        if (!uid || !token) {
            setMessage("Invalid password reset link");
            setIsError(true);
        }
    }, [uid, token]);

    const handlePasswordConfirm = async () => {
        setMessage("");
        setIsError(false);

        if (!newPassword || !confirmPassword) {
            setMessage("Please fill in all fields");
            setIsError(true);
            return;
        }

        if (newPassword !== confirmPassword) {
            setMessage("Passwords do not match");
            setIsError(true);
            return;
        }

        if (newPassword.length < 8) {
            setMessage("Password must be at least 8 characters long");
            setIsError(true);
            return;
        }

        setIsLoading(true);
        try {
            const response = await confirmPasswordReset(uid, token, newPassword);
            setMessage(response.message || "Password reset successfully!");
            setIsSuccess(true);

            // Redirect to login page after 3 seconds
            setTimeout(() => {
                navigate("/login");
            }, 3000);
        } catch (error) {
            setMessage(error.message || "Failed to reset password. Please try again.");
            setIsError(true);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen">
            {/* Left side - Image */}
            <div className="hidden md:block md:w-1/2">
                <img
                    src="/unsplash pics/siyuan-g_V2rt6iG7A-unsplash.jpg"
                    alt="Restaurant exterior at night"
                    className="w-full h-full object-cover"
                />
            </div>

            {/* Right side - Form */}
            <div className="w-full md:w-1/2 bg-slate-800 p-8 flex items-center justify-center">
                <div className="w-full max-w-md space-y-8">
                    <div className="text-center">
                        <h2 className="text-3xl font-bold text-yellow-500 mb-4">
                            Set New Password
                        </h2>
                        {isSuccess ? (
                            <p className="text-gray-300 mb-8">
                                Your password has been reset successfully! You will be redirected to the login page.
                            </p>
                        ) : (
                            <p className="text-gray-300 mb-8">
                                Please enter your new password
                            </p>
                        )}
                    </div>

                    {!isSuccess ? (
                        <div className="space-y-6">
                            <input
                                type="password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="New password"
                                className="w-full px-4 py-3 bg-slate-700 border border-gray-600 rounded-md text-white focus:border-yellow-500 focus:outline-none"
                            />
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Confirm new password"
                                className="w-full px-4 py-3 bg-slate-700 border border-gray-600 rounded-md text-white focus:border-yellow-500 focus:outline-none"
                            />
                            <div className="text-sm text-gray-400 mb-4">
                                Password must be at least 8 characters long
                            </div>
                            <button
                                onClick={handlePasswordConfirm}
                                disabled={isLoading}
                                className="w-full bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isLoading ? "Processing..." : "Reset Password"}
                            </button>
                        </div>
                    ) : (
                        <div className="text-center">
                            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-6">
                                <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                                </svg>
                            </div>
                            <p className="text-gray-300 mb-4">
                                Redirecting you to login page...
                            </p>
                            <Link
                                to="/login"
                                className="inline-block bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors"
                            >
                                Go to Login Now
                            </Link>
                        </div>
                    )}

                    {!isSuccess && (
                        <div className="text-center">
                            <Link
                                to="/login"
                                className="inline-flex items-center text-gray-400 hover:text-gray-300"
                            >
                                <svg
                                    className="w-4 h-4 mr-2"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M15 19l-7-7 7-7"
                                    />
                                </svg>
                                Back To Login
                            </Link>
                        </div>
                    )}

                    {message && (
                        <p
                            className={`text-center text-sm ${isSuccess ? "text-green-500" : "text-red-500"
                                }`}
                        >
                            {message}
                        </p>
                    )}
                </div>
            </div>
        </div>
    );
}

export default PasswordResetConfirmPage;