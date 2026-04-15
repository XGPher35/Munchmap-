import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchRecommendations } from "../components/api";
import { useAuth } from '../context/AuthContext.jsx';
import { fetchSelectedCategories } from '../components/api';

function SurveyPage() {
    const navigate = useNavigate();
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [scrollPosition, setScrollPosition] = useState(0);
    const scrollContainerRef = useRef(null);
    const [error, setError] = useState(null);
    const { setIsNewSignup, user_id } = useAuth();
    const isEditingPreferences = sessionStorage.getItem('canEditPreferences') === 'true';

    useEffect(() => {
        if (!isEditingPreferences) return;
        const load = async () => {
            try {
                const selCat = await fetchSelectedCategories();
                const userCats = selCat.find(cat => cat.userId === user_id)?.selectedCategories || [];
                const preSelected = categories
                    .filter(c => userCats.includes(c.name))
                    .map(c => c.id);
                setSelectedCategories(preSelected);
            } catch (e) {
                console.error(e);
            }
        };
        load();
    }, []);



    const categories = [
        { id: 1, name: 'Burger', image: '/form_images/Burger.png' },
        { id: 2, name: 'American', image: '/form_images/American.png' },
        { id: 3, name: 'Mexican', image: '/form_images/Mexican.png' },
        { id: 4, name: 'Italian', image: '/form_images/Italian.png' },
        { id: 5, name: 'Japanese', image: '/form_images/Japanese.png' },
        { id: 6, name: 'Asian Fusion', image: '/form_images/Asian Fusion.png' },
        { id: 7, name: 'Mediterranean', image: '/form_images/Mediterranean.png' },
        { id: 8, name: 'Food Trucks', image: '/form_images/Food Trucks.png' },
        { id: 9, name: 'Breakfast and Brunch', image: '/form_images/Breakfast and Brunch.png' },
        { id: 10, name: 'Seafood', image: '/form_images/Seafood.png' },
        { id: 11, name: 'Cocktail Bars', image: '/form_images/Cocktail Bars.png' },
        { id: 12, name: 'Steakhouses', image: '/form_images/Steakhouses.png' },
        { id: 13, name: 'Chicken Wings', image: '/form_images/Chicken Wings.png' },
        { id: 14, name: 'Sushi Bars', image: '/form_images/Sushi Bars.png' },
        { id: 15, name: 'Bakeries', image: '/form_images/Bakeries.png' },
        { id: 16, name: 'Coffee & Tea', image: '/form_images/Coffee and Tea.png' },
        { id: 17, name: 'Food Trucks', image: '/form_images/Food Trucks.png' },
        { id: 18, name: 'Juice Bars & Smoothies', image: '/form_images/Juice Bar and Smoothies.png' },
        { id: 19, name: 'Himalayan/Nepalese', image: '/form_images/Nepalese and Himalayan.png' },
        { id: 20, name: 'Pizza', image: '/form_images/Pizza.png' },
        { id: 21, name: 'Salad', image: '/form_images/Salad.png' },
        { id: 22, name: 'Sandwiches', image: '/form_images/Sandwich.png' },
    ];

    const toggleCategory = (categoryId) => {
        if (selectedCategories.includes(categoryId)) {
            setSelectedCategories(selectedCategories.filter(id => id !== categoryId));
        } else {
            setSelectedCategories([...selectedCategories, categoryId]);
        }
    };

    const handleScroll = () => {
        if (scrollContainerRef.current) {
            const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
            const maxScroll = scrollHeight - clientHeight;
            const scrollPercentage = maxScroll > 0 ? scrollTop / maxScroll : 0;
            setScrollPosition(scrollPercentage);
        }
    };

    useEffect(() => {
        const scrollContainer = scrollContainerRef.current;
        if (scrollContainer) {
            scrollContainer.addEventListener('scroll', handleScroll);
            handleScroll();
            return () => scrollContainer.removeEventListener('scroll', handleScroll);
        }
    }, []);

    const scrollbarHeight = 450;
    const scrollbarIndicatorHeight = Math.max(20, scrollbarHeight * 0.3);
    const maxTranslateY = scrollbarHeight - scrollbarIndicatorHeight;
    const translateY = scrollPosition * maxTranslateY;

    const handleSubmit = async () => {
        try {
            // Check if no categories are selected
            if (selectedCategories.length === 0) {
                setError("Please select at least one category");
                return;
            }

            const selectedCategoryNames = categories
                .filter(category => selectedCategories.includes(category.id))
                .map(category => category.name);

            console.log("Selected categories:", selectedCategoryNames);

            const recommendations = await fetchRecommendations(selectedCategoryNames);
            console.log("Received recommendations:", recommendations);

            setError(null); // Clear any previous errors
            setIsNewSignup(false);
            sessionStorage.removeItem('canEditPreferences');
            navigate("/", { replace: true, state: { restaurants: recommendations, categories: selectedCategoryNames } });


        } catch (error) {
            console.error("Failed to get recommendations:", error);
            setError("Failed to get recommendations. Please try again.");
        }
    };

    return (
        <div className="flex items-center justify-center min-h-screen bg-gray-900">
            <div className="bg-gray-800 rounded-lg p-8 w-full max-w-5xl relative min-h-[600px]">
                <h2 className="text-2xl font-bold text-center mb-10 text-yellow-400">Select Your Preferred Categories</h2>

                <div className="relative">
                    <div
                        ref={scrollContainerRef}
                        className="grid grid-cols-4 gap-8 overflow-y-auto max-h-[450px] py-4 pr-4"
                        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                    >
                        {categories.map((category) => (
                            <div
                                key={category.id}
                                className={`cursor-pointer rounded-lg overflow-hidden relative h-40 ${selectedCategories.includes(category.id) ? 'ring-2 ring-yellow-400' : ''}`}
                                onClick={() => toggleCategory(category.id)}
                            >
                                <img
                                    src={category.image}
                                    alt={category.name}
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute bottom-0 w-full bg-black bg-opacity-60 text-center py-2">
                                    <p className="text-white text-sm font-medium">{category.name}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="absolute top-0 right-0 h-[450px] flex items-start">
                        <div className="h-full w-1 bg-gray-700 rounded-full mr-1 relative">
                            <div
                                className="w-1 bg-yellow-400 rounded-full absolute top-0 left-0"
                                style={{
                                    height: `${scrollbarIndicatorHeight}px`,
                                    transform: `translateY(${translateY}px)`,
                                    transition: 'transform 0.1s',
                                }}
                            ></div>
                        </div>
                    </div>
                </div>

                <div className="flex justify-center mt-10 gap-8 flex-col items-center">
                    {error && (
                        <p className="text-red-500 mb-4 text-sm">{error}</p>
                    )}
                    <div className="flex gap-8">
                        <button className="px-4 py-1.5 border border-yellow-400 text-yellow-400 rounded text-sm hover:bg-yellow-400 hover:bg-opacity-10 transition-colors" onClick={() => navigate("/login")}>
                            Go to Home
                        </button>
                        <button className="px-4 py-1.5 bg-yellow-400 text-gray-900 font-medium rounded text-sm hover:bg-yellow-500 transition-colors" onClick={handleSubmit}>
                            Submit Preferences
                        </button>
                    </div>
                </div>

                <style jsx>{`
                    div::-webkit-scrollbar {
                        display: none;
                    }
                `}</style>
            </div>
        </div>
    );
}

export default SurveyPage;