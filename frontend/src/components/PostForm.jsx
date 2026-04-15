import React, { useState } from 'react';
import axios from 'axios';
import { Image, X, Loader, Send, AlertCircle } from 'lucide-react';

const PostForm = ({ onNewPost, onClose }) => {
    const [content, setContent] = useState('');
    const [image, setImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!content.trim()) return;

        setIsSubmitting(true);
        setError(null);

        try {
            const formData = new FormData();
            formData.append('content', content);
            if (image) {
                formData.append('image', image);
            }

            const response = await axios.post('http://localhost:8000/posts/create/', formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
                withCredentials: true,
            });

            onNewPost(response.data.post);
            setContent('');
            setImage(null);
            setImagePreview(null);
            if (onClose) onClose();
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to create post');
            console.error('Error creating post:', err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleImageChange = (e) => {
        if (e.target.files[0]) {
            const file = e.target.files[0];
            setImage(file);

            // Create image preview
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const removeImage = () => {
        setImage(null);
        setImagePreview(null);
    };

    return (
        <div className="bg-white rounded-lg shadow-md p-5">
            <h3 className="text-xl font-semibold text-gray-800 mb-4">Create a Post</h3>

            {error && (
                <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded">
                    <div className="flex items-center">
                        <AlertCircle size={20} className="text-red-500 mr-2" />
                        <p className="text-red-700">{error}</p>
                    </div>
                </div>
            )}

            <form onSubmit={handleSubmit}>
                <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="What's on your mind?"
                    disabled={isSubmitting}
                    className="w-full border border-gray-300 rounded-lg p-4 mb-4 resize-none h-32 focus:border-blue-500 focus:ring focus:ring-blue-200 focus:ring-opacity-50"
                />

                {/* Image preview */}
                {imagePreview && (
                    <div className="mb-4 relative">
                        <div className="relative rounded-lg overflow-hidden border border-gray-200">
                            <img
                                src={imagePreview}
                                alt="Preview"
                                className="w-full h-auto max-h-64 object-contain"
                            />
                            <button
                                type="button"
                                onClick={removeImage}
                                className="absolute top-2 right-2 bg-gray-800 bg-opacity-60 text-white rounded-full p-1 hover:bg-opacity-80 transition"
                                aria-label="Remove image"
                            >
                                <X size={16} />
                            </button>
                        </div>
                        <p className="text-sm text-gray-600 mt-1 truncate">
                            {image?.name}
                        </p>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Image upload button */}
                    <label
                        htmlFor="post-image"
                        className={`flex items-center gap-2 px-4 py-2 rounded-md cursor-pointer transition ${image
                            ? 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                            : 'bg-gray-50 text-gray-700 hover:bg-gray-100'
                            }`}
                    >
                        <Image size={18} />
                        <span>{image ? 'Change Image' : 'Add Image'}</span>
                        <input
                            type="file"
                            id="post-image"
                            accept="image/*"
                            onChange={handleImageChange}
                            disabled={isSubmitting}
                            className="hidden"
                        />
                    </label>

                    {/* Action buttons */}
                    <div className="flex gap-3 ml-auto">
                        {onClose && (
                            <button
                                type="button"
                                onClick={onClose}
                                disabled={isSubmitting}
                                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition disabled:opacity-50"
                            >
                                Cancel
                            </button>
                        )}
                        <button
                            type="submit"
                            disabled={isSubmitting || !content.trim()}
                            className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600 transition flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? (
                                <>
                                    <Loader size={16} className="animate-spin" />
                                    <span>Posting...</span>
                                </>
                            ) : (
                                <>
                                    <Send size={16} />
                                    <span>Post</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </div>
    );
};

export default PostForm;