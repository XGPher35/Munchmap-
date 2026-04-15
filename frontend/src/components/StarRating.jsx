import { Star } from 'lucide-react';

const StarRating = ({ stars, size = 14 }) => (
    <div className="flex items-center">
        {[...Array(5)].map((_, i) => (
            <Star
                key={i}
                size={size}
                className={i < Math.floor(stars)
                    ? 'fill-yellow-500 text-yellow-500'
                    : 'text-gray-300'}
            />
        ))}
    </div>
);

export default StarRating;