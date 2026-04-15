import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MapPin, Star } from 'lucide-react';
import RestaurantStatus from './RestaurantStatus';
import FavoriteButton from '../customFunctions/FavoriteButton.jsx';

const UNSPLASH_ACCESS_KEY = import.meta.env.VITE_UNSPLASH_ACCESS_KEY;
const UNSPLASH_CACHE_KEY = 'unsplash_cache';
const RATE_LIMIT = 50;
const RATE_WINDOW_MS = 60 * 60 * 1000;

const getCache = () => JSON.parse(localStorage.getItem(UNSPLASH_CACHE_KEY) || '{"images":{},"requests":[]}');
const saveCache = (cache) => localStorage.setItem(UNSPLASH_CACHE_KEY, JSON.stringify(cache));

const RestaurantCard = ({ restaurant, index = 0, onFavoriteToggle, isFavorite = false }) => {
    const navigate = useNavigate();
    const favorited = isFavorite;
    
    // Determine the primary image to display
    let primaryImage = null;
    if (restaurant.photos && restaurant.photos.length > 0) {
        const photoUrl = restaurant.photos[0].url;
        primaryImage = photoUrl.startsWith('/') ? `http://localhost:8000${photoUrl}` : photoUrl;
    }
    
    const [imageUrl, setImageUrl] = useState(primaryImage || restaurant.image_url || restaurant.image);

    const handleFavoriteClick = async (e) => {
        e.stopPropagation();
        const added = await toggleFavorite(restaurant);
        if (added !== undefined) {
            onFavoriteToggle?.(restaurant.business_id, added);
        }
    };

    useEffect(() => {
        if (imageUrl) return;

        const fetchUnsplashImage = async () => {
            const cacheKey = restaurant.business_id;
            const cache = getCache();

            if (cache.images[cacheKey]) {
                setImageUrl(cache.images[cacheKey]);
                return;
            }

            const now = Date.now();
            cache.requests = cache.requests.filter(t => now - t < RATE_WINDOW_MS);

            if (cache.requests.length >= RATE_LIMIT) {
                console.warn('Unsplash rate limit reached');
                return;
            }

            try {
                const response = await fetch(`https://api.unsplash.com/photos/random?query=restaurant,food&client_id=${UNSPLASH_ACCESS_KEY}`);
                if (!response.ok) return;
                const data = await response.json();
                if (data?.urls?.regular) {
                    cache.images[cacheKey] = data.urls.regular;
                    cache.requests.push(now);
                    saveCache(cache);
                    setImageUrl(data.urls.regular);
                }
            } catch (err) {
                console.error('Error fetching Unsplash image:', err);
            }
        };

        fetchUnsplashImage();
    }, [imageUrl, restaurant.business_id]);

    const handleClick = () => {
        navigate(
            `/restaurant/${restaurant.business_id}?name=${encodeURIComponent(restaurant.name)}&address=${encodeURIComponent(restaurant.address)}`
        );
    };

    const handleFavorite = async (e) => {
        e.stopPropagation();

        if (!isLoggedIn) {
            alert("You must be logged in to favorite restaurants");
            return;
        }

        if (isToggling) return;

        setIsToggling(true);

        try {
            const response = await fetch('http://localhost:8000/api/toggle_favorite/', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ business_id: restaurant.business_id }),
                credentials: 'include'
            });

            if (response.ok) {
                const data = await response.json();
                const added = data.action === 'added';
                onFavoriteToggle?.(restaurant.business_id, added);
            } else if (response.status === 401) {
                alert("Not authorized. Please log in.");
            }
        } catch (err) {
            console.error('Error toggling favorite:', err);
        } finally {
            setIsToggling(false);
        }
    };

    const categories = restaurant.categories
        ? restaurant.categories.split(',').map(c => c.trim()).filter(Boolean)
        : [];
    const visibleCats = categories.slice(0, 3);
    const extraCount = categories.length - visibleCats.length;

    const stars = Math.round(restaurant.stars || 0);

    return (
        <div
            onClick={handleClick}
            className="group relative rounded-2xl overflow-hidden cursor-pointer shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-1.5 bg-white border border-gray-100 flex flex-col"
            style={{ fontFamily: "'DM Sans', sans-serif" }}
        >
            <div className="relative h-56 w-full overflow-hidden shrink-0">
                <img
                    src={imageUrl || "/api/placeholder/400/320"}
                    alt={restaurant.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent opacity-90" />

                <FavoriteButton
                    businessId={restaurant.business_id}
                    isFavorite={isFavorite}
                    onFavoriteToggle={onFavoriteToggle}
                    className="absolute top-4 right-4"
                />

                <div className="absolute bottom-0 left-0 right-0 p-5">
                    <h3 className="text-white font-bold text-xl leading-tight truncate drop-shadow-md"
                        style={{ fontFamily: "'Playfair Display', serif" }}>
                        {restaurant.name}
                    </h3>

                    <div className="flex items-center gap-2 mt-2">
                        <div className="flex items-center">
                            <Star size={14} className="fill-yellow-400 text-yellow-400 mr-1" />
                            <span className="text-white font-semibold text-sm tracking-tight">
                                {restaurant.stars?.toFixed(1)}
                            </span>                        </div>
                        <span className="text-white/60 text-xs">({restaurant.review_count?.toLocaleString()} reviews)</span>
                    </div>

                    {(restaurant.full_address || restaurant.address) && (
                        <div className="flex items-center gap-1.5 mt-2 text-white/80">
                            <MapPin size={14} className="shrink-0" />
                            <p className="text-xs truncate font-medium">
                                {restaurant.full_address || restaurant.address}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            <div className="p-5 flex flex-col justify-between grow">
                <div className="mb-3">
                    <RestaurantStatus hours={restaurant.hours} />
                </div>
                <div className="flex flex-wrap gap-2">
                    {visibleCats.map((cat, i) => (
                        <span key={i}
                            className="px-3 py-1 text-xs rounded-full bg-gray-50 text-gray-600 border border-gray-100 hover:bg-gray-100 hover:border-gray-200 transition-all duration-200">
                            {cat}
                        </span>
                    ))}
                    {extraCount > 0 && (
                        <span className="px-3 py-1 text-xs rounded-full bg-gray-100 text-gray-700 font-medium">
                            +{extraCount}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RestaurantCard;