import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Heart, Clock, MoreVertical, Trash2 } from 'lucide-react';
import './CommentSection.css'

const CommentSection = ({ postId, currentUser }) => {
    const [comments, setComments] = useState([]);
    const [newComment, setNewComment] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [showDropdown, setShowDropdown] = useState(null);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(null);

    useEffect(() => {
        fetchComments();
    }, [postId]);

    useEffect(() => {
        console.log(`User looking at comments: ${currentUser} and comment user is `)
    }, [currentUser]);

    const fetchComments = async () => {
        try {
            const response = await axios.get(`http://localhost:8000/posts/${postId}/comments/`);
            setComments(response.data.comments);
            setLoading(false);
        } catch (error) {
            setError('Failed to load comments');
            console.error('Error fetching comments:', error);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!newComment.trim()) return;

        try {
            const response = await axios.post(
                `http://localhost:8000/posts/${postId}/addcomments/`,
                { content: newComment },
                {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            console.log('Full response:', response.data);
            setComments([response.data.comment, ...comments]);
            setNewComment('');
        } catch (error) {
            setError('Failed to add comment');
            console.error('Error adding comment:', error);
        }
    };

    const handleDeleteComment = async (commentId) => {
        try {
            await axios.delete(
                `http://localhost:8000/comments/${commentId}/`,
                {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    }
                }
            );
            setComments(comments.filter(comment => comment.id !== commentId));
        } catch (error) {
            setError('Failed to delete comment');
            console.error('Error deleting comment:', error);
        }
    };


    const toggleCommentLike = async (commentId) => {
        try {
            const response = await axios.post(
                `http://localhost:8000/comments/${commentId}/like/`,
                {},
                {
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('authToken')}`
                    }
                }
            );
            setComments(comments.map(comment => {
                if (comment.id === commentId) {
                    return {
                        ...comment,
                        user_has_liked: response.data.liked,
                        like_count: response.data.like_count
                    };
                }
                return comment;
            }));
        } catch (error) {
            setError('Failed to toggle like');
            console.error('Error toggling comment like:', error);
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

    if (loading) return <div className="p-4 text-center text-gray-500">Loading comments...</div>;
    if (error) return <div className="p-4 text-center text-red-500">{error}</div>;

    return (
        <div className="comment-section bg-gray-50 p-4">
            {currentUser && (
                <form onSubmit={handleSubmit} className="mb-6">
                    <textarea
                        value={newComment}
                        onChange={(e) => setNewComment(e.target.value)}
                        placeholder="Write a comment..."
                        className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                        rows="3"
                        required
                    />
                    <div className="flex justify-end mt-2">
                        <button
                            type="submit"
                            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition"
                        >
                            Post Comment
                        </button>
                    </div>
                </form>
            )}

            <div className="space-y-4">
                {comments.length > 0 ? (
                    comments.map(comment => {
                        const canDelete = currentUser && (currentUser === comment.user.username);

                        return (
                            <div key={comment.id} className="bg-white rounded-lg shadow-sm p-4 border border-gray-100">
                                <div className="flex items-center">
                                    <div className="h-8 w-8 rounded-full bg-gradient-to-br from-gray-400 to-gray-600 text-white flex items-center justify-center font-bold text-sm">
                                        {comment.user.username.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="ml-3 flex-grow">
                                        <h4 className="font-medium text-gray-800">{comment.user.username}</h4>
                                        <div className="flex items-center text-xs text-gray-500">
                                            <Clock size={12} className="mr-1" />
                                            {formatDate(comment.created_at)}
                                        </div>
                                    </div>

                                    {/* Options dropdown menu */}
                                    {canDelete && (
                                        <div className="relative">
                                            <button
                                                className="p-1 text-gray-500 hover:bg-gray-100 rounded-full"
                                                onClick={() => setShowDropdown(showDropdown === comment.id ? null : comment.id)}
                                            >
                                                <MoreVertical size={16} />
                                            </button>

                                            {showDropdown === comment.id && (
                                                <div className="absolute right-0 mt-1 bg-white border rounded-md shadow-lg z-10 w-40">
                                                    <ul>
                                                        <li>
                                                            <button
                                                                className="flex items-center w-full px-4 py-2 text-left text-red-600 hover:bg-gray-100"
                                                                onClick={() => {
                                                                    setShowDropdown(null);
                                                                    setShowDeleteConfirm(comment.id);
                                                                }}
                                                            >
                                                                <Trash2 size={16} className="mr-2" />
                                                                Delete Comment
                                                            </button>
                                                        </li>
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Comment content */}
                                <div className="mt-2 text-gray-700 whitespace-pre-line">
                                    {comment.content}
                                </div>

                                {/* Comment actions */}
                                <div className="mt-3 flex items-center">
                                    <button
                                        onClick={() => toggleCommentLike(comment.id)}
                                        className={`flex items-center text-sm ${comment.user_has_liked
                                            ? 'text-red-500 hover:text-red-600'
                                            : 'text-gray-500 hover:text-gray-600'
                                            }`}
                                        disabled={!currentUser}
                                    >
                                        <Heart
                                            size={16}
                                            className="mr-1"
                                            fill={comment.user_has_liked ? "currentColor" : "none"}
                                        />
                                        <span>{comment.like_count}</span>
                                    </button>
                                </div>

                                {/* Delete confirmation dialog */}
                                {showDeleteConfirm === comment.id && (
                                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                                        <div className="bg-white rounded-lg p-6 max-w-sm mx-4">
                                            <h3 className="text-lg font-medium text-gray-900 mb-2">Delete Comment</h3>
                                            <p className="text-gray-500 mb-4">Are you sure you want to delete this comment? This action cannot be undone.</p>
                                            <div className="flex justify-end gap-3">
                                                <button
                                                    className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300"
                                                    onClick={() => setShowDeleteConfirm(null)}
                                                >
                                                    Cancel
                                                </button>
                                                <button
                                                    className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700"
                                                    onClick={() => {
                                                        handleDeleteComment(comment.id);
                                                        setShowDeleteConfirm(null);
                                                    }}
                                                >
                                                    Delete
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })
                ) : (
                    <div className="text-center py-6 text-gray-500">No comments yet</div>
                )}
            </div>
        </div>
    );
};

export default CommentSection;