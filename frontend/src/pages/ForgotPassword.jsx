import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../components/api';

function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleGetCode = async (e) => {
        e.preventDefault();
        setIsLoading(true);
        try {
            const response = await requestPasswordReset(email);
            setMessage(response.message);
        } catch (error) {
            setMessage('Error sending reset code. Please try again later.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex min-h-screen">
            {/* Left side - Image */}
            <div className="hidden md:block md:w-1/2">
                <img 
                    src="/api/placeholder/800/600"
                    alt="Restaurant kitchen with neon open sign"
                    className="w-full h-full object-cover"
                />
            </div>

            {/* Right side - Form */}
            <div className="w-full md:w-1/2 bg-slate-800 p-8 flex items-center justify-center">
                <div className="w-full max-w-md space-y-8">
                    <div className="text-center">
                        <h2 className="text-3xl font-bold text-yellow-500 mb-4">
                            Forgot Password
                        </h2>
                        <p className="text-gray-300 text-sm mb-8">
                            Forgot Your Password? Please Enter Your Email<br />
                            And Get The Code
                        </p>
                    </div>

                    <form onSubmit={handleGetCode} className="space-y-6">
                        <div>
                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Enter Your Email"
                                className="w-full bg-transparent border border-gray-600 rounded-md px-4 py-3 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-yellow-500 transition-colors"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Get Your Code
                        </button>
                    </form>

                    {message && (
                        <p className="text-center text-sm text-red-500">
                            {message}
                        </p>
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
                </div>
            </div>
        </div>
    );
}

export default ForgotPasswordPage;