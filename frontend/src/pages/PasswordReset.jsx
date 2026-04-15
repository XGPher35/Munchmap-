import React, { useState } from "react";
import { resetPassword } from "../components/api";
import { Link } from "react-router-dom";

function PasswordResetPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handlePasswordReset = async () => {
    if (!email) {
      setMessage("Please enter your email");
      return;
    }

    setIsLoading(true);
    try {
      const response = await resetPassword(email);
      setMessage(response.message);
      console.log("Response here: ", response)
      setEmailSent(true);
    } catch (error) {
      console.log("Errors: ", error)
      if (error.response && error.response.status === 404) {
        setMessage("Email not registered");
      } else {
        setMessage(
          error.message || "Error sending password reset email. Please try again."
        );
      }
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
              Reset Password
            </h2>
            {emailSent ? (
              <p className="text-gray-300 mb-8">
                We've sent a password reset link to your email. Please check your inbox.
              </p>
            ) : (
              <p className="text-gray-300 mb-8">
                Enter your email to receive a password reset link
              </p>
            )}
          </div>

          {!emailSent ? (
            <div className="space-y-6">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full px-4 py-3 bg-slate-700 border border-gray-600 rounded-md text-white focus:border-yellow-500 focus:outline-none"
              />
              <button
                onClick={handlePasswordReset}
                disabled={isLoading}
                className="w-full bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? "Sending..." : "Send Reset Link"}
              </button>
            </div>
          ) : (
            <div className="text-center">
              <p className="text-gray-300 mb-4">
                Didn't receive the email? Check your spam folder or try again.
              </p>
              <button
                onClick={handlePasswordReset}
                disabled={isLoading}
                className="w-full bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoading ? "Resending..." : "Resend Email"}
              </button>
            </div>
          )}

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

          {message && (
            <p className={`text-center text-sm ${emailSent ? "text-green-500" : "text-red-500"}`}>
              {message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default PasswordResetPage;