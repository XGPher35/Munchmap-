import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Heart, MessageCircle, Clock, MoreVertical, Trash2 } from 'lucide-react';
import CommentSection from './CommentSection.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const Post = ({ post, onPostDeleted }) => {
    const { username: currentUser } = useAuth();
    const [isLiked, setIsLiked] = useState(post.user_has_liked);
    const [likeCount, setLikeCount] = useState(post.like_count);
    const [showComments, setShowComments] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);


    const handleDeletePost = async () => {
        try {
            await axios.delete(`http://localhost:8000/posts/${post.id}/`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                }
            });
            onPostDeleted(post.id);
        } catch (error) {
            console.error('Error deleting post:', error);
        }
    };

    const toggleLike = async () => {
        try {
            setIsLoading(true);
            const response = await axios.post(`http://localhost:8000/posts/${post.id}/like/`, {}, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                }
            });
            setIsLiked(response.data.liked);
            setLikeCount(response.data.like_count);
        } catch (error) {
            console.error('Error toggling like:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    // Check if current user is post creator
    const canDelete = currentUser && currentUser === post.username;

    useEffect(() => {
        console.log(`User ${currentUser} can delete post ${post.username} & canDelete = ${canDelete}`)
    }, [post, canDelete, currentUser]);


    return (
        <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-100">
            {/* Post header with user info and options menu */}
            <div className="flex items-center p-4 border-b">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 text-white flex items-center justify-center font-bold text-lg">
                    {post.username.charAt(0).toUpperCase()}
                </div>
                <div className="ml-3 flex-grow">
                    <h3 className="font-medium text-gray-800">{post.username}</h3>
                    <div className="flex items-center text-xs text-gray-500">
                        <Clock size={12} className="mr-1" />
                        {formatDate(post.created_at)}
                    </div>
                </div>

                {/* Options dropdown menu */}
                {canDelete && (
                    <div className="relative">
                        <button
                            className="p-2 text-gray-500 hover:bg-gray-100 rounded-full"
                            onClick={() => setShowDropdown(!showDropdown)}
                        >
                            <MoreVertical size={18} />
                        </button>

                        {showDropdown && (
                            <div className="absolute right-0 mt-1 bg-white border rounded-md shadow-lg z-10 w-40">
                                <ul>
                                    <li>
                                        <button
                                            className="flex items-center w-full px-4 py-2 text-left text-red-600 hover:bg-gray-100"
                                            onClick={() => {
                                                setShowDropdown(false);
                                                setShowDeleteConfirm(true);
                                            }}
                                        >
                                            <Trash2 size={16} className="mr-2" />
                                            Delete Post
                                        </button>
                                    </li>
                                </ul>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Delete confirmation dialog */}
            {showDeleteConfirm && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-sm mx-4">
                        <h3 className="text-lg font-medium text-gray-900 mb-2">Delete Post</h3>
                        <p className="text-gray-500 mb-4">Are you sure you want to delete this post? This action cannot be undone.</p>
                        <div className="flex justify-end gap-3">
                            <button
                                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
                                onClick={() => setShowDeleteConfirm(false)}
                            >
                                Cancel
                            </button>
                            <button
                                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
                                onClick={() => {
                                    handleDeletePost();
                                    setShowDeleteConfirm(false);
                                }}
                            >
                                Delete
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Post content */}
            <div className="p-4">
                <p className="text-gray-700 mb-4 whitespace-pre-line">{post.content}</p>

                {/* Image with improved styling */}
                {post.image && (
                    <div className="rounded-lg overflow-hidden bg-gray-100 mb-3">
                        <img
                            src={`http://localhost:8000/${post.image}`}
                            alt="Post content"
                            className="w-full h-auto object-contain max-h-96"
                            onError={(e) => {
                                console.error("Image failed to load:", post.image);
                                e.target.src = "/api/placeholder/600/400";
                                e.target.alt = "Image failed to load";
                            }}
                        />
                    </div>
                )}
            </div>

            {/* Post metrics */}
            <div className="px-4 py-2 border-t border-b text-xs text-gray-500 bg-gray-50">
                <div className="flex justify-between">
                    <span>{likeCount > 0 ? `${likeCount} ${likeCount === 1 ? 'like' : 'likes'}` : 'No likes yet'}</span>
                    <span>{post.comment_count > 0 ? `${post.comment_count} ${post.comment_count === 1 ? 'comment' : 'comments'}` : 'No comments yet'}</span>
                </div>
            </div>

            {/* Post actions */}
            <div className="flex justify-between px-2 py-2">
                <button
                    onClick={toggleLike}
                    disabled={isLoading}
                    className={`flex items-center justify-center flex-1 py-2 rounded-md transition ${isLiked
                        ? 'text-red-500 hover:bg-red-50'
                        : 'text-gray-500 hover:bg-gray-50'
                        }`}
                >
                    <Heart
                        size={18}
                        className="mr-2"
                        fill={isLiked ? "currentColor" : "none"}
                    />
                    {isLiked ? 'Liked' : 'Like'}
                </button>

                <button
                    onClick={() => setShowComments(!showComments)}
                    className="flex items-center justify-center flex-1 py-2 text-gray-500 rounded-md hover:bg-gray-50 transition"
                >
                    <MessageCircle size={18} className="mr-2" />
                    Comments
                </button>
            </div>

            {/* Comment section with smooth transition */}
            <div className={`overflow-hidden transition-all duration-300 ${showComments ? 'max-h-screen border-t' : 'max-h-0'}`}>
                {showComments &&
                    <CommentSection
                        postId={post.id}
                        currentUser={currentUser}
                    />}
            </div>
        </div>
    );
};

export default Post;