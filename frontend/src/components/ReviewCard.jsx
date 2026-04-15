import { Star, Clock } from 'lucide-react';
import StarRating from './StarRating';

const ReviewCard = ({ review, onReact, showRestaurantLink = true }) => {
    return (
        <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-r from-yellow-400 to-orange-500 flex items-center justify-center text-white font-bold">
                        {review.restaurant_name?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h3 className="font-semibold">{review.restaurant_name}</h3>
                        <div className="flex items-center gap-1 text-xs text-gray-400">
                            <Clock size={12} />
                            {new Date(review.date).toLocaleDateString()}
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-1 bg-yellow-100 px-3 py-1 rounded-full">
                    <Star size={14} className="fill-yellow-500 text-yellow-500" />
                    <span className="font-medium text-sm">{review.stars}</span>
                </div>
            </div>

            <p className="text-gray-700 mb-4">{review.text}</p>

            <div className="flex items-center justify-between">
                <div className="flex gap-3 text-sm">
                    {['useful', 'funny', 'cool'].map((type) => {
                        const emoji = { useful: '👍', funny: '😂', cool: '😎' }[type];
                        return (
                            <button
                                key={type}
                                onClick={() => onReact?.(review.review_id, type)}
                                className={`flex items-center gap-1 px-2 py-1 rounded-full transition-colors
                                    ${review.user_has_reacted?.[type]
                                        ? 'bg-yellow-100 text-yellow-600'
                                        : 'text-gray-400 hover:bg-gray-100'}`}
                            >
                                {emoji} {review[type] ?? 0}
                            </button>
                        );
                    })}
                </div>
                {showRestaurantLink && (
                    <a
                        href={`/restaurant/${review.business_id}?name=${encodeURIComponent(review.restaurant_name)}&address=${encodeURIComponent(review.restaurant_address)}`}
                        className="text-blue-500 hover:underline text-sm"
                    >
                        View Restaurant →
                    </a>
                )}
            </div>
        </div>
    );
};

export default ReviewCard;