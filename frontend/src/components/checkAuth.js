import { useState, useEffect } from 'react';
import axios from 'axios';

export function useAuth() {
    const [auth, setAuth] = useState({
        isLoggedIn: false,
        user: null,
        loading: true
    });

    useEffect(() => {
        const checkAuth = async () => {
            try {
                const response = await axios.get('/auth/status/', {
                    withCredentials: true
                });
                setAuth({
                    isLoggedIn: true,
                    user: response.data,
                    loading: false
                });
            } catch (error) {
                setAuth({
                    isLoggedIn: false,
                    user: null,
                    loading: false
                });
            }
        };

        checkAuth();
    }, []);

    return auth;
}