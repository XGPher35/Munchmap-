import React, { useState, useEffect } from 'react';
import axios from 'axios';
import Post from '../components/Post.jsx';
import PostForm from '../components/PostForm.jsx';
import NavBar from '../components/NavBar.jsx';
import './CommunityPage.css'; // Create this file for styling
import { MessageCircle, PlusCircle } from 'lucide-react';

const CommunityPage = () => {
    const [posts, setPosts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showPostForm, setShowPostForm] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [error, setError] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);

    useEffect(() => {
        fetchPosts();
    }, []);



    const fetchPosts = async () => {
        try {
            const response = await axios.get('http://localhost:8000/posts/');
            setPosts(response.data.posts || []);
            console.log("Received post data: ", response.data.posts)

            if (response.data.posts.length > 0) {
                setCurrentUser({ username: response.data.posts[0].username });
            }

            setLoading(false);
        } catch (err) {
            setError('Failed to load posts');
            console.error('Error fetching posts:', err);
            setPosts([]);
        } finally {
            setLoading(false);
        }
    };

    const handleNewPost = (newPost) => {
        setPosts([newPost, ...posts]);
        setShowPostForm(false);
    };

    const handlePostDeleted = (postId) => {
        setPosts(posts.filter(post => post.id !== postId));
    };

    if (error) {
        return (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
                <strong className="font-bold">Error! </strong>
                <span className="block sm:inline">{error}</span>
            </div>
        );
    }
    const PostModal = () => {
        return (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6 mx-4">
                    <div className="flex justify-between items-center mb-4">
                        <button
                            onClick={() => setIsModalOpen(false)}
                            className="text-gray-500 hover:text-gray-700"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                    <PostForm onNewPost={handleNewPost} onClose={() => setIsModalOpen(false)} />
                </div>
            </div>
        );
    };

    if (error) {
        return (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative" role="alert">
                <strong className="font-bold">Error! </strong>
                <span className="block sm:inline">{error}</span>
            </div>
        );
    }


    return (
        <div className="community-page-background min-h-screen py-8">
            <div className="max-w-2xl mx-auto px-4">
                {/* Header with gradient background */}
                <NavBar />
                <div className="bg-gradient-to-r from-yellow-400 to-amber-500 rounded-lg shadow-md mt-12 mb-6 p-6">
                    <div className="flex justify-between items-center">
                        <h1 className="text-3xl font-bold text-gray-800">Community</h1>
                        <button
                            className="bg-white text-amber-600 hover:bg-amber-50 font-medium px-4 py-2 rounded-md flex items-center gap-2 transition shadow-sm"
                            onClick={() => setIsModalOpen(true)}
                        >
                            <PlusCircle size={18} /> Create Post
                        </button>
                    </div>
                    <p className="text-amber-800 mt-2">Connect with others and share your experiences</p>
                </div>
                {/* Quick post creation button */}
                <div className="bg-white rounded-lg shadow-md p-4 mb-6 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-lg">
                        {currentUser ? currentUser.username.charAt(0).toUpperCase() : 'G'}
                    </div>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="w-full bg-gray-100 rounded-full p-3 text-gray-500 text-left hover:bg-gray-200 transition"
                    >
                        What's on your mind?
                    </button>
                </div>

                {/* Loading state */}
                {loading ? (
                    <div className="text-center py-10">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-500 mx-auto mb-4"></div>
                        <p className="text-gray-600">Loading posts...</p>
                    </div>
                ) : (
                    /* Posts list */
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
                            <div className="text-center py-12 bg-white rounded-lg shadow-md">
                                <div className="mx-auto w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                                    <MessageCircle size={24} className="text-gray-400" />
                                </div>
                                <p className="text-gray-500 mb-4">No posts yet. Be the first to share something!</p>
                                <button
                                    onClick={() => setIsModalOpen(true)}
                                    className="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2 rounded-md transition"
                                >
                                    Create First Post
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Post Creation Modal */}
            {isModalOpen && <PostModal />}
        </div>
    );
};

export default CommunityPage;