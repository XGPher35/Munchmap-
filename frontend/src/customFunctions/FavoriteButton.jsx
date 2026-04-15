import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function FavoriteButton({ businessId, isFavorite, onFavoriteToggle, className = "" }) {
    const [isToggling, setIsToggling] = useState(false);
    const { isLoggedIn } = useAuth();

    const handleFavorite = async (e) => {
        e.stopPropagation();

        if (!isLoggedIn) {
            alert("You must be logged in to favorite restaurants!");
            return;
        }

        if (isToggling) return;
        setIsToggling(true);

        try {
            const response = await fetch('http://localhost:8000/api/toggle_favorite/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ business_id: businessId }),
                credentials: 'include'
            });

            if (response.ok) {
                const data = await response.json();
                onFavoriteToggle?.(businessId, data.action === 'added');
            } else if (response.status === 401) {
                alert("Not authorized. Please log in.");
            }
        } catch (err) {
            console.error('Error toggling favorite:', err);
        } finally {
            setIsToggling(false);
        }
    };

    return (
        <button
            onClick={handleFavorite}
            disabled={isToggling}
            className={`w-10 h-10 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-300 z-10 
                ${isFavorite
                    ? 'bg-red-500 text-white shadow-lg shadow-red-500/30 scale-105'
                    : 'bg-white/90 text-gray-400 hover:bg-white hover:text-red-500'
                } ${className}`}
        >
            <Heart size={18} className={isFavorite ? 'fill-current' : ''} />
        </button>
    );
}