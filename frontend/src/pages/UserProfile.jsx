import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { User, Star, MessageCircle, Heart, Clock, Settings, Image, Bookmark } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import Post from '../components/Post.jsx';
import NavBar from "../components/NavBar";
import RestaurantCard from '../components/RestaurantCard';
import ReviewCard from '../components/ReviewCard';
import { useAuth } from '../context/AuthContext.jsx';

const UserProfile = () => {
    const { username: loggedInUsername } = useAuth();
    const { username } = useParams();
    const [currentUser, setCurrentUser] = useState(null);
    const [posts, setPosts] = useState([]);
    const [reviews, setReviews] = useState([]);
    const [favorites, setFavorites] = useState([]);
    const [activeTab, setActiveTab] = useState('posts');
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [reviewIndex, setReviewIndex] = useState(0);
    const navigate = useNavigate();

    // Simplified state management - Consolidated profile data
    const [profileData, setProfileData] = useState({
        username: '',
        profile_image: null,
        initials: '',
        bio: 'An avid foodie!',
        post_count: 0,
        favorite_restaurants: [],
        date_joined: '',
        is_current_user: false
    });

    useEffect(() => {
        const fetchData = async () => {
            try {
                setIsLoading(true);

                setCurrentUser(loggedInUsername);

                // Fetch profile data for the username in the URL parameter (not authData.username)
                const profileResponse = await axios.get(`http://localhost:8000/api/user/${username}/`);

                // Set the profile data with the correct is_current_user flag
                setProfileData({
                    ...profileResponse.data,
                    is_current_user: loggedInUsername === username
                });

                // Fetch user posts for the profile user
                const postsResponse = await axios.get(`http://localhost:8000/api/user_posts/${username}/`);
                setPosts(postsResponse.data.posts || []);
                console.log("POSTS:", postsResponse.data);

                // Fetch user reviews for the profile user
                const reviewsResponse = await axios.get(`http://localhost:8000/api/user_reviews/${username}/`);
                setReviews(reviewsResponse.data.reviews || []);
                console.log("REVIEWS: ", reviewsResponse.data)

                const favoritesResponse = await axios.get(
                    `http://localhost:8000/api/user_favorites/${username}/`
                );
                setFavorites(favoritesResponse.data.favorites || []);
                console.log("Favorites loaded:", favoritesResponse.data);


            } catch (error) {
                console.error('Error fetching profile data:', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchData();
    }, [username, currentUser]);

    const handlePostDeleted = (postId) => {
        setPosts(posts.filter(post => post.id !== postId));
        setProfileData(prev => ({
            ...prev,
            post_count: prev.post_count - 1
        }));
    };

    const handleReaction = async (reviewId, reactionType) => {
        try {
            const response = await fetch(`http://localhost:8000/api/reviews/${reviewId}/react/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ reaction_type: reactionType, action: 'toggle' }),
                credentials: 'include'
            });
            if (response.ok) {
                const data = await response.json();
                setReviews(prev => prev.map(r =>
                    r.review_id === reviewId ? {
                        ...r,
                        [reactionType]: data.new_count,
                        user_has_reacted: { ...r.user_has_reacted, [reactionType]: data.has_reacted }
                    } : r
                ));
            }
        } catch (err) {
            console.error('Error reacting:', err);
        }
    };



    const handleBioChange = (e) => {
        setProfileData({ ...profileData, bio: e.target.value });
    };

    const handleSaveBio = async () => {
        try {
            await axios.put('http://localhost:8000/api/update_profile/',
                { bio: profileData.bio },
                {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    }
                }
            );
            setIsEditing(false);
        } catch (error) {
            console.error('Error updating bio:', error);
        }
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const formData = new FormData();
        formData.append('profile_image', file);

        try {
            setIsUploading(true);
            const response = await axios.post(
                'http://localhost:8000/api/upload_profile_image/',
                formData,
                {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    }
                }
            );
            setProfileData({
                ...profileData,
                profile_image: response.data.profile_image
            });
        } catch (error) {
            console.error('Error uploading profile image:', error);
        } finally {
            setIsUploading(false);
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    if (isLoading) {
        return (
            <div className="flex justify-center items-center h-screen">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (!profileData.username) {
        return <div className="flex justify-center items-center h-screen">User not found</div>;
    }

    return (
        <div className="max-w-4xl mx-auto px-4 py-8">
            {/* Profile Header - Beautified with better spacing and visual hierarchy */}
            <div className="flex flex-col md:flex-row items-start md:items-center gap-8 mb-10 bg-white rounded-xl shadow-sm p-6">
                <NavBar />

                <div className="relative group">
                    <div className="w-36 h-36 rounded-full bg-gradient-to-r from-blue-400 to-purple-500 overflow-hidden flex items-center justify-center shadow-md">
                        {profileData.profile_image ? (
                            <img
                                src={`http://localhost:8000${profileData.profile_image}`}
                                alt="Profile"
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <span className="text-5xl font-bold text-white">
                                {profileData.initials || (profileData.username ? profileData.username.charAt(0).toUpperCase() : 'U')}
                            </span>
                        )}
                    </div>
                    {profileData.is_current_user && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black bg-opacity-0 group-hover:bg-opacity-50 rounded-full transition-all cursor-pointer">
                            <label htmlFor="profile-upload" className="opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                                {isUploading ? (
                                    <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-white"></div>
                                ) : (
                                    <div className="p-3 bg-white bg-opacity-80 rounded-full">
                                        <Image className="text-blue-500" size={20} />
                                    </div>
                                )}
                                <input
                                    id="profile-upload"
                                    type="file"
                                    accept="image/*"
                                    onChange={handleImageUpload}
                                    className="hidden"
                                    disabled={isUploading}
                                />
                            </label>
                        </div>
                    )}
                </div>

                <div className="flex-1">
                    <div className="flex items-center justify-between mb-3">
                        <h1 className="text-3xl font-bold text-gray-800">{profileData.username}</h1>
                        {profileData.is_current_user && (
                            <button
                                onClick={() => setIsEditing(!isEditing)}
                                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-full text-gray-700 transition-colors"
                            >
                                <Settings size={16} />
                                <span>{isEditing ? "Cancel Editing" : "Edit Profile"}</span>
                            </button>
                        )}
                        {profileData.is_current_user && (
                            <button
                                onClick={() => {
                                    sessionStorage.setItem('canEditPreferences', 'true');
                                    navigate('/survey');
                                }} className="flex items-center gap-2 px-4 py-2 bg-yellow-400 hover:bg-yellow-500 rounded-full text-gray-900 transition-colors"
                            >
                                <Settings size={16} />
                                <span>Edit Preferences</span>
                            </button>
                        )}
                    </div>



                    {isEditing ? (
                        <div className="mb-4">
                            <textarea
                                value={profileData.bio}
                                onChange={handleBioChange}
                                placeholder="Tell us about yourself..."
                                className="w-full p-3 border border-gray-300 rounded-lg mb-3 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                                rows="3"
                            />
                            <div className="flex gap-2">
                                <button
                                    onClick={handleSaveBio}
                                    className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                                >
                                    Save Bio
                                </button>
                                <button
                                    onClick={() => setIsEditing(false)}
                                    className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    ) : (
                        <p className="text-gray-600 mb-4 text-lg">{profileData.bio}</p>
                    )}

                    <div className="flex gap-6 text-sm text-gray-500">
                        <div className="flex items-center">
                            <MessageCircle size={16} className="mr-2 text-blue-500" />
                            <span className="font-semibold">
                                {profileData.post_count} posts
                            </span>
                        </div>

                        <div className="flex items-center">
                            <Star size={16} className="mr-2 text-yellow-500" />
                            <span className="font-semibold">
                                {reviews.length} review{reviews.length !== 1 ? 's' : ''}
                            </span>
                        </div>

                        <div className="flex items-center">
                            <Clock size={16} className="mr-2 text-blue-500" />
                            Member since {formatDate(profileData.date_joined)}
                        </div>
                    </div>
                </div>
            </div>

            {/* Navigation Tabs - Beautified with better styling */}
            <div className="border-b border-gray-200 mb-8">
                <nav className="flex space-x-8">
                    <button
                        onClick={() => setActiveTab('posts')}
                        className={`py-4 px-3 border-b-2 font-medium text-sm flex items-center ${activeTab === 'posts'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                    >
                        <MessageCircle size={16} className="mr-2" />
                        Posts
                    </button>
                    <button
                        onClick={() => { setActiveTab('reviews'); setReviewIndex(0); }}
                        className={`py-4 px-3 border-b-2 font-medium text-sm flex items-center ${activeTab === 'reviews'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                    >
                        <Star size={16} className="mr-2" />
                        Reviews
                    </button>
                    <button
                        onClick={() => setActiveTab('favorites')}
                        className={`py-4 px-3 border-b-2 font-medium text-sm flex items-center ${activeTab === 'favorites'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                    >
                        <Bookmark size={16} className="mr-2" />
                        Favorites
                    </button>
                </nav>
            </div>

            <div>
                {/* Posts Tab */}
                {activeTab === 'posts' && (
                    <div className="space-y-6">
                        {posts.length > 0 ? (
                            posts.map(post => (
                                <Post
                                    key={post.id}
                                    post={post}
                                    onPostDeleted={handlePostDeleted}
                                />
                            ))
                        ) : (
                            <div className="text-center py-16 bg-white rounded-lg shadow-sm">
                                <MessageCircle size={48} className="mx-auto mb-4 text-gray-300" />
                                <p className="text-xl text-gray-500 font-medium">No posts yet</p>
                                {profileData.is_current_user && (
                                    <p className="text-gray-400 mt-2">Share your food adventures to see them here!</p>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {/* Reviews tab */}
                {activeTab === 'reviews' && (
                    <div>
                        {reviews.length > 0 ? (
                            <div className="relative">
                                <div className="overflow-hidden">
                                    <div
                                        className="flex transition-transform duration-300 ease-in-out"
                                        style={{ transform: `translateX(-${reviewIndex * 100}%)` }}
                                    >
                                        {reviews.map(review => (
                                            <div key={review.review_id} className="min-w-full px-2">
                                                <ReviewCard review={review} onReact={handleReaction} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between mt-4">
                                    <button onClick={() => setReviewIndex(i => Math.max(i - 1, 0))}
                                        disabled={reviewIndex === 0}
                                        className="px-4 py-2 bg-gray-100 rounded-full disabled:opacity-30 hover:bg-gray-200">←</button>
                                    <span className="text-sm text-gray-400">{reviewIndex + 1} / {reviews.length}</span>
                                    <button onClick={() => setReviewIndex(i => Math.min(i + 1, reviews.length - 1))}
                                        disabled={reviewIndex === reviews.length - 1}
                                        className="px-4 py-2 bg-gray-100 rounded-full disabled:opacity-30 hover:bg-gray-200">→</button>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-16 bg-white rounded-lg shadow-sm">
                                <Star size={48} className="mx-auto mb-4 text-gray-300" />
                                <p className="text-xl text-gray-500">No reviews yet!</p>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'favorites' && (
                    <div>
                        <div className="flex items-baseline gap-2 mb-4">
                            <h2 className="font-semibold text-lg" style={{ fontFamily: "'Playfair Display', serif" }}>
                                Saved restaurants
                            </h2>
                            {favorites.length > 0 && (
                                <span className="text-sm text-gray-400">{favorites.length} place{favorites.length !== 1 ? 's' : ''}</span>
                            )}
                        </div>

                        {favorites.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                                {favorites.map((restaurant, idx) => (
                                    <RestaurantCard
                                        key={restaurant.business_id}
                                        restaurant={restaurant}
                                        address={restaurant.address}
                                        index={idx}
                                        isFavorite={true}
                                        onFavoriteToggle={(id, added) => {
                                            if (!added) setFavorites(prev => prev.filter(r => r.business_id !== id));
                                        }}
                                        showBookmark={true}
                                    />
                                ))}
                            </div>
                        ) : (
                            <div className="text-center py-16 bg-white rounded-lg">
                                <Bookmark size={40} className="mx-auto mb-3 text-gray-200" />
                                <p className="text-gray-400">No saved restaurants yet</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default UserProfile;