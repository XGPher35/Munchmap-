import { createContext, useContext, useState, useEffect } from 'react';
import { checkAuthStatus as checkAuthStatusAPI } from '../components/api.js';
import { getAuthToken } from '../components/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {

    const [authData, setAuthData] = useState({
        isLoggedIn: false,
        username: null,
        user_id: null,
        is_staff: false,
    });
    const [authLoading, setAuthLoading] = useState(true);

    const [isNewSignup, setIsNewSignup] = useState(false);

    const refreshAuth = async () => {
        try {
            const data = await checkAuthStatusAPI();
            setAuthData({
                isLoggedIn: data.isLoggedIn || false,
                username: data.username || null,
                user_id: data.user_id || null,
                is_staff: data.is_staff || false,
            });
        } catch (error) {
            console.error("Error checking auth:", error);
            setAuthData({ isLoggedIn: false, username: null, user_id: null, is_staff: false });
        } finally {
            setAuthLoading(false);
        }
    };

    useEffect(() => {
        refreshAuth();
    }, []);

    return (
        <AuthContext.Provider value={{ ...authData, authLoading, refreshAuth, isNewSignup, setIsNewSignup }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}

export default AuthContext;
