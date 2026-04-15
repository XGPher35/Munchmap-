import React from "react";
import { useNavigate, Link } from "react-router-dom";

import { useState, useEffect, useRef } from 'react';
import { useAuth } from "../context/AuthContext";

function NavBar() {
    const [isOpen, setIsOpen] = useState(false);
    const [isBusinessOpen, setIsBusinessOpen] = useState(false);
    const navigate = useNavigate();

    const { isLoggedIn, is_staff: isBusiness, user_id: currentUser, username } = useAuth();

    const dropdownRef = useRef(null);
    const businessDropdownRef = useRef(null);


    useEffect(() => {
        function handleClickOutside(event) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const [showAboutPopup, setShowAboutPopup] = useState(false);

    const handleLogout = () => {
        navigate("/logout");
    };

    const homeFunction = () => {
        navigate("/")
    }

    const handleLogin = () => {
        navigate("/login");
    }

    const handleCommunity = () => {
        console.log("YAY")
        navigate("/community");
    }


    const handleSignUp = () => {
        navigate("/signup");
    }

    const handleBusinessLogin = () => {
        navigate('/logout', {
            state: {
                redirectTo: '/login',
                redirectState: {
                    isBusiness: true,
                    logoutReason: 'business_login'
                }
            }
        });
    }

    const handleAddBusiness = () => {
        navigate('/logout', {
            state: {
                redirectTo: '/signup',
                redirectState: {
                    isBusiness: true,
                    logoutReason: 'business_signup'
                }
            }
        });
    }

    const handleProfileClick = () => {
        if (isBusiness) { navigate(`/businessprofile/${currentUser}`) }
        else { navigate(`/profile/${username}`) }
    }


    return (
        <>
            <header className="absolute top-0 left-0 w-full bg-transparent z-10 before:content-[''] before:absolute before:w-full before:h-full before:bg-white before:opacity-25">
                <div className="container mx-auto px-4 py-3 flex justify-between items-center relative z-1">
                    <button onClick={homeFunction}><h1 className="text-2xl font-bold text-yellow-500">MunchMap</h1></button>
                    <div className="flex items-center space-x-4">

                        {/* Business Dropdown */}
                        <div className="relative" ref={businessDropdownRef}>
                            <button
                                onClick={() => { handleCommunity(); }}
                                className="px-4 mr-4 py-2 text-gray-100 bg-yellow-500 rounded-md hover:bg-yellow-600 transition-colors"
                            >
                                Community
                            </button>
                            {!isBusiness && (
                                <button
                                    onClick={() => setIsBusinessOpen(!isBusinessOpen)}
                                    className="px-4 py-2 text-gray-100 bg-yellow-500 rounded-md hover:bg-yellow-600 transition-colors"
                                >
                                    Business
                                </button>
                            )}


                            {isBusinessOpen && (
                                <div className="absolute right-0 mt-2 w-48 bg-slate-800 rounded-md shadow-lg py-1 z-50 border border-yellow-500/20">
                                    <button
                                        onClick={() => {
                                            setIsBusinessOpen(false);
                                            handleAddBusiness();
                                        }}
                                        className="block w-full text-left px-4 py-2 text-gray-100 hover:bg-slate-700 transition-colors"
                                    >
                                        <div className="flex items-center">
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                className="h-5 w-5 mr-2"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M12 4v16m8-8H4"
                                                />
                                            </svg>
                                            Add a Business
                                        </div>
                                    </button>
                                    <button
                                        onClick={() => {
                                            setIsBusinessOpen(false);
                                            handleBusinessLogin();
                                        }}
                                        className="block w-full text-left px-4 py-2 text-gray-100 hover:bg-slate-700 transition-colors"
                                    >
                                        <div className="flex items-center">
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                className="h-5 w-5 mr-2"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                                                />
                                            </svg>
                                            Business Login
                                        </div>
                                    </button>
                                </div>
                            )}
                        </div>
                        {!isLoggedIn && (
                            <>
                                {/* Login and Signup Buttons */}
                                <button
                                    onClick={handleLogin}
                                    className="px-4 py-2 text-gray-100 bg-yellow-500 rounded-md hover:bg-yellow-600 transition-colors"
                                >
                                    Login
                                </button>
                                <button
                                    onClick={handleSignUp}
                                    className="px-4 py-2 text-gray-100 bg-yellow-500 rounded-md hover:bg-yellow-600 transition-colors"
                                >
                                    Sign Up
                                </button>
                            </>
                        )}

                        {isLoggedIn && (
                            <div className="relative" ref={dropdownRef}>
                                {/* Profile Button */}
                                <button
                                    onClick={() => setIsOpen(!isOpen)}
                                    className="flex items-center justify-center w-10 h-10 bg-yellow-500 rounded-full hover:bg-yellow-600 transition-colors"
                                >
                                    <svg
                                        xmlns="http://www.w3.org/2000/svg"
                                        className="h-6 w-6 text-slate-900"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                        />
                                    </svg>
                                </button>


                                {/* Dropdown Menu */}
                                {isOpen && (
                                    <div className="absolute right-0 mt-2 w-48 bg-slate-800 rounded-md shadow-lg py-1 z-50 border border-yellow-500/20">
                                        <button
                                            onClick={() => {
                                                setIsOpen(false);
                                            }}
                                            className="block w-full text-left px-4 py-2 text-gray-100 hover:bg-slate-700 transition-colors"
                                        >
                                            <div className="flex items-center" onClick={handleProfileClick}>
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    className="h-5 w-5 mr-2"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                                                    />
                                                </svg>
                                                View Profile
                                            </div>
                                        </button>

                                        <button
                                            onClick={handleLogout}
                                            className="block w-full text-left px-4 py-2 text-gray-100 hover:bg-slate-700 transition-colors"
                                        >
                                            <div className="flex items-center">
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    className="h-5 w-5 mr-2"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                                                    />
                                                </svg>
                                                Logout
                                            </div>
                                        </button>

                                        <button
                                            onClick={() => {
                                                setIsOpen(false);
                                                setShowAboutPopup(true);
                                            }}
                                            className="block w-full text-left px-4 py-2 text-gray-100 hover:bg-slate-700 transition-colors"
                                        >
                                            <div className="flex items-center">
                                                <svg
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    className="h-5 w-5 mr-2"
                                                    fill="none"
                                                    viewBox="0 0 24 24"
                                                    stroke="currentColor"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                                    />
                                                </svg>
                                                About
                                            </div>
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </header>
            {/* About Popup */}
            {showAboutPopup && (
                <div className="fixed inset-0 flex items-center justify-center z-50 backdrop-blur-sm">
                    <div className="bg-slate-800 border border-yellow-500/20 rounded-lg p-6 max-w-sm w-full mx-4 shadow-xl animate-fade-in">
                        <div className="text-center">
                            <h3 className="text-xl font-bold text-yellow-500 mb-2">About</h3>
                            <p className="text-gray-100 mt-5 mb-2">
                                Munchmap: Restaurant Recommendation App
                            </p>
                            <button
                                onClick={() => setShowAboutPopup(false)}
                                className="mt-4 px-4 py-2 bg-yellow-500 text-slate-900 rounded-md hover:bg-yellow-400 transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    )
}

export default NavBar;
