import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { fetchRestaurants } from '../components/temp_api';
import './search.css';
import NavBar from '../components/NavBar';
import SearchComponent from "../components/SearchComponent";
import RestaurantCard from '../components/RestaurantCard';
import { fetchFavorites } from '../components/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const PRICE_RANGES = [
    { label: '$', description: 'Cheap', values: [1] },
    { label: '$$', description: 'Mid Range', values: [2, 3] },
    { label: '$$$', description: 'Expensive', values: [4] },
];

const PRIMARY_ATTRIBUTES = [
    'outdoor_seating', 'good_for_kids', 'restaurants_good_for_groups',
    'dogs_allowed', 'restaurants_take_out', 'restaurants_delivery',
    'restaurants_reservations', 'has_tv', 'happy_hour',
    'wheelchair_accessible', 'drive_thru', 'business_accepts_credit_cards'
];

const ATTRIBUTE_FIELD_MAP = {
    outdoor_seating: 'outdoor_seating',
    good_for_kids: 'good_for_kids',
    restaurants_good_for_groups: 'restaurants_good_for_groups',
    dogs_allowed: 'dogs_allowed',
    restaurants_take_out: 'restaurants_take_out',
    restaurants_delivery: 'restaurants_delivery',
    restaurants_reservations: 'restaurants_reservations',
    restaurants_table_service: 'restaurants_table_service',
    restaurants_counter_service: 'restaurants_counter_service',
    bike_parking: 'bike_parking',
    business_accepts_credit_cards: 'business_accepts_credit_cards',
    business_accepts_bitcoin: 'business_accepts_bitcoin',
    has_tv: 'has_tv',
    happy_hour: 'happy_hour',
    wheelchair_accessible: 'wheelchair_accessible',
    caters: 'caters',
    drive_thru: 'drive_thru',
    good_for_dancing: 'good_for_dancing',
    coat_check: 'coat_check',
    byob: 'byob',
    open_24_hours: 'open_24_hours',
    by_appointment_only: 'by_appointment_only',
    accepts_insurance: 'accepts_insurance',
    business_parking_garage: 'business_parking_garage',
    business_parking_lot: 'business_parking_lot',
    business_parking_street: 'business_parking_street',
    business_parking_valet: 'business_parking_valet',
};

const ATTRIBUTE_LABELS = {
    outdoor_seating: 'Outdoor Seating', good_for_kids: 'Good for Kids',
    restaurants_good_for_groups: 'Good for Groups', dogs_allowed: 'Dogs Allowed',
    restaurants_take_out: 'Takeout', restaurants_delivery: 'Delivery',
    restaurants_reservations: 'Takes Reservations', restaurants_table_service: 'Table Service',
    restaurants_counter_service: 'Counter Service', bike_parking: 'Bike Parking',
    business_accepts_credit_cards: 'Accepts Credit Cards', business_accepts_bitcoin: 'Accepts Bitcoin',
    has_tv: 'Has TV', happy_hour: 'Happy Hour', wheelchair_accessible: 'Wheelchair Accessible',
    caters: 'Catering', drive_thru: 'Drive Thru', good_for_dancing: 'Good for Dancing',
    coat_check: 'Coat Check', byob: 'BYOB', open_24_hours: 'Open 24 Hours',
    by_appointment_only: 'By Appointment Only', accepts_insurance: 'Accepts Insurance',
    business_parking_garage: 'Parking: Garage', business_parking_lot: 'Parking: Lot',
    business_parking_street: 'Parking: Street', business_parking_valet: 'Parking: Valet',
};

const US_STATES = [
    ['AL', 'Alabama'], ['AK', 'Alaska'], ['AZ', 'Arizona'], ['AR', 'Arkansas'],
    ['CA', 'California'], ['CO', 'Colorado'], ['CT', 'Connecticut'], ['DE', 'Delaware'],
    ['FL', 'Florida'], ['GA', 'Georgia'], ['HI', 'Hawaii'], ['ID', 'Idaho'],
    ['IL', 'Illinois'], ['IN', 'Indiana'], ['IA', 'Iowa'], ['KS', 'Kansas'],
    ['KY', 'Kentucky'], ['LA', 'Louisiana'], ['ME', 'Maine'], ['MD', 'Maryland'],
    ['MA', 'Massachusetts'], ['MI', 'Michigan'], ['MN', 'Minnesota'], ['MS', 'Mississippi'],
    ['MO', 'Missouri'], ['MT', 'Montana'], ['NE', 'Nebraska'], ['NV', 'Nevada'],
    ['NH', 'New Hampshire'], ['NJ', 'New Jersey'], ['NM', 'New Mexico'], ['NY', 'New York'],
    ['NC', 'North Carolina'], ['ND', 'North Dakota'], ['OH', 'Ohio'], ['OK', 'Oklahoma'],
    ['OR', 'Oregon'], ['PA', 'Pennsylvania'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'],
    ['SD', 'South Dakota'], ['TN', 'Tennessee'], ['TX', 'Texas'], ['UT', 'Utah'],
    ['VT', 'Vermont'], ['VA', 'Virginia'], ['WA', 'Washington'], ['WV', 'West Virginia'],
    ['WI', 'Wisconsin'], ['WY', 'Wyoming']
];

const RESULTS_PER_PAGE_OPTIONS = [12, 24, 48];

const RestaurantSearch = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { username } = useAuth();
    const queryParams = new URLSearchParams(location.search);
    const initialSearchTerm = queryParams.get('q') || '';
    const initialLocation = queryParams.get('state') || '';

    const [searchValues, setSearchValues] = useState({ term: initialSearchTerm, location: initialLocation });
    const [restaurants, setRestaurants] = useState([]);
    const [error, setError] = useState();
    const [filteredRestaurants, setFilteredRestaurants] = useState([]);
    const [selectedCategories, setSelectedCategories] = useState([]);
    const [tempSelectedCategories, setTempSelectedCategories] = useState([]);
    const [showAllCategories, setShowAllCategories] = useState(false);
    const [showAllAttributes, setShowAllAttributes] = useState(false);
    const visibleAttributes = showAllAttributes
        ? Object.keys(ATTRIBUTE_FIELD_MAP)
        : PRIMARY_ATTRIBUTES;
    const [apiResponse, setApiResponse] = useState(null);
    const [sortOption, setSortOption] = useState('recommended');
    const [showGrid, setShowGrid] = useState(false);
    const [selectedAttributes, setSelectedAttributes] = useState({});

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [resultsPerPage, setResultsPerPage] = useState(12);




    // Price and location filter state
    const [selectedPrice, setSelectedPrice] = useState(null);
    const [selectedState, setSelectedState] = useState(initialLocation);

    const uniqueCategories = apiResponse?.metadata?.unique_categories || [];
    const categoryCounts = apiResponse?.metadata?.category_counts || {};
    const visibleCategoriesCount = 10;
    const attributeCounts = apiResponse?.metadata?.attribute_counts || {};
    const [favorites, setFavorites] = useState({});

    const handleFavoriteToggle = (id, added) => {
        setFavorites(prev => ({ ...prev, [id]: added }));
    };

    const handleMainSearch = async (term, loc = '') => {
        try {
            const response = await fetchRestaurants(term, true);
            if (response?.success) {
                setRestaurants(response.restaurants);
                setFilteredRestaurants(response.restaurants);
                setApiResponse(response);
                console.log("RESPONSE's here: ", response)
                const params = new URLSearchParams();
                if (term) params.set('q', term);
                if (loc) params.set('state', loc);
                navigate(`?${params.toString()}`);
                setShowGrid(true);
            } else {
                setError(response?.error || 'No restaurants found');
            }
        } catch (err) {
            setError('Network error occurred');
        }
    };

    useEffect(() => {
        const load = async () => {
            if (!username) return;
            const favs = await fetchFavorites(username);
            setFavorites(favs);
        };

        load();
    }, [username]);

    // Single combined filter effect
    useEffect(() => {
        let result = [...restaurants];

        // Category filter
        if (selectedCategories.length > 0) {
            result = result.filter(r => {
                if (!r.categories) return false;
                return selectedCategories.some(cat =>
                    r.categories.toLowerCase().includes(cat.toLowerCase())
                );
            });
        }

        // Attribute filter
        const activeAttributes = Object.keys(selectedAttributes).filter(k => selectedAttributes[k] === true);
        if (activeAttributes.length > 0) {
            result = result.filter(r => {
                if (!r.attributes) return false;
                return activeAttributes.every(attrKey => r.attributes[attrKey] === true);
            });
        }

        // Price filter — restaurants_price_range_2 is inside r.attributes
        if (selectedPrice) {
            const range = PRICE_RANGES.find(p => p.label === selectedPrice);
            if (range) {
                result = result.filter(r => {
                    const price = r.attributes?.restaurants_price_range_2;
                    if (price == null) return false;
                    return range.values.includes(Math.round(price));
                });
            }
        }

        // Location filter — sidebar selectedState takes priority, falls back to SearchComponent state
        const activeState = selectedState || searchValues.location;
        if (activeState) {
            result = result.filter(r =>
                r.state && r.state.toUpperCase() === activeState.toUpperCase()
            );
        }

        // Sort
        if (sortOption === 'highestRated') result.sort((a, b) => b.stars - a.stars);
        else if (sortOption === 'mostReviews') result.sort((a, b) => b.review_count - a.review_count);

        setFilteredRestaurants(result);
        setCurrentPage(1); // Reset to page 1 when filters change
    }, [selectedCategories, selectedAttributes, selectedPrice, selectedState, searchValues.location, sortOption, restaurants]);

    const handleSuggestionSearch = async (term) => {
        try {
            return await fetchRestaurants(term, false);
        } catch (err) {
            return { success: false, error: 'Network error occurred' };
        }
    };

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const hasSearchParams = params.has('q');
        if (hasSearchParams) {
            setShowGrid(true);
            handleMainSearch(params.get('q') || '', params.get('state') || '');
            setSearchValues({ term: params.get('q') || '', location: params.get('state') || '' });
            if (params.get('state')) setSelectedState(params.get('state'));
        } else {
            setShowGrid(false);
        }
    }, [location.search]);

    const toggleCategory = (category) => {
        setSelectedCategories(prev =>
            prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
        );
    };

    const toggleAttribute = (attrKey) => {
        setSelectedAttributes(prev => ({ ...prev, [attrKey]: !prev[attrKey] }));
    };

    const handleApplyFilters = () => {
        setSelectedCategories([...tempSelectedCategories]);
        setShowAllCategories(false);
    };

    const activeAttributeCount = Object.values(selectedAttributes).filter(Boolean).length;

    const clearAllFilters = () => {
        setSelectedCategories([]);
        setSelectedAttributes({});
        setSelectedPrice(null);
        setSelectedState('');
    };

    const anyFilterActive = selectedCategories.length > 0 || activeAttributeCount > 0
        || selectedPrice !== null || selectedState !== '';

    return (
        <div className="flex min-h-screen bg-gray-900">

            {/* Sidebar */}
            <div className="w-64 bg-gray-800 p-5 flex-shrink-0 h-screen sticky top-0 overflow-y-auto z-40">
                <div className="flex items-center justify-between mt-4 mb-6">
                    <h2 className="text-yellow-400 text-2xl font-semibold mt-12">Filters</h2>
                    {anyFilterActive && (
                        <button onClick={clearAllFilters} className="text-xs text-yellow-400 hover:underline">
                            Clear all
                        </button>
                    )}
                </div>

                {/* Location filter */}
                <div className="mb-8">
                    <h3 className="text-yellow-400 text-xl mb-3">Location</h3>
                    <select
                        value={selectedState}
                        onChange={e => setSelectedState(e.target.value)}
                        className="w-full bg-gray-600 text-white text-sm rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                    >
                        <option value="">All States</option>
                        {US_STATES.map(([abbr, name]) => (
                            <option key={abbr} value={abbr}>{name} ({abbr})</option>
                        ))}
                    </select>
                    {selectedState && (
                        <button onClick={() => setSelectedState('')} className="mt-1 text-xs text-yellow-400 hover:underline">
                            Clear
                        </button>
                    )}
                </div>

                {/* Price filter */}
                <div className="mb-8">
                    <h3 className="text-yellow-400 text-xl mb-3">Price</h3>
                    <div className="flex gap-2">
                        {PRICE_RANGES.map(({ label, description }) => (
                            <button
                                key={label}
                                onClick={() => setSelectedPrice(prev => prev === label ? null : label)}
                                title={description}
                                className={`flex-1 py-1.5 rounded-md text-sm font-medium transition-colors ${selectedPrice === label
                                    ? 'bg-yellow-400 text-gray-900'
                                    : 'bg-gray-600 text-white hover:bg-gray-500'
                                    }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                    {selectedPrice && (
                        <p className="mt-1 text-xs text-gray-400">
                            {PRICE_RANGES.find(p => p.label === selectedPrice)?.description}
                            <button onClick={() => setSelectedPrice(null)} className="ml-2 text-yellow-400 hover:underline">Clear</button>
                        </p>
                    )}
                </div>

                {/* Category filter */}
                <div className="mb-8">
                    <h3 className="text-yellow-400 text-xl mb-3">Category</h3>
                    <div className="flex flex-wrap gap-2">
                        {uniqueCategories.slice(0, visibleCategoriesCount).map(category => (
                            <button
                                key={category}
                                onClick={() => toggleCategory(category)}
                                className={`px-3 py-1.5 rounded-full text-xs ${selectedCategories.includes(category)
                                    ? 'bg-yellow-400 text-gray-900 font-medium'
                                    : 'bg-gray-600 text-gray-200 hover:bg-gray-500'
                                    }`}
                            >
                                {category} <span className="opacity-70">({categoryCounts[category]})</span>
                            </button>
                        ))}
                    </div>
                    {uniqueCategories.length > visibleCategoriesCount && (
                        <button
                            onClick={() => { setTempSelectedCategories([...selectedCategories]); setShowAllCategories(true); }}
                            className="text-yellow-400 mt-2 text-sm hover:underline"
                        >
                            See All ({uniqueCategories.length})
                        </button>
                    )}

                    {showAllCategories && (
                        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                            <div className="bg-gray-800 p-6 rounded-lg max-w-2xl w-full max-h-[80vh] overflow-y-auto">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-yellow-400 text-xl">Select Categories</h3>
                                    <button onClick={() => setShowAllCategories(false)} className="text-white hover:text-yellow-400 text-lg">✕</button>
                                </div>
                                <div className="flex flex-wrap gap-2 mb-4">
                                    {uniqueCategories.map(category => (
                                        <button key={category}
                                            onClick={() => setTempSelectedCategories(prev =>
                                                prev.includes(category) ? prev.filter(c => c !== category) : [...prev, category]
                                            )}
                                            className={`px-3 py-1.5 rounded-full text-xs ${tempSelectedCategories.includes(category)
                                                ? 'bg-yellow-400 text-gray-900 font-medium'
                                                : 'bg-gray-600 text-gray-200 hover:bg-gray-500'
                                                }`}
                                        >
                                            {category} <span className="opacity-70">({categoryCounts[category]})</span>
                                        </button>
                                    ))}
                                </div>
                                <div className="flex justify-between items-center pt-4 border-t border-gray-700">
                                    <span className="text-gray-400 text-sm">{tempSelectedCategories.length} selected</span>
                                    <button onClick={handleApplyFilters}
                                        className="bg-yellow-400 hover:bg-yellow-300 text-gray-900 px-4 py-2 rounded-md font-medium">
                                        Apply Filters
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Features / Attributes filter */}
                <div className="mb-8">
                    <h3 className="text-yellow-400 text-xl mb-3">
                        Features
                        {activeAttributeCount > 0 && (
                            <span className="ml-2 bg-yellow-400 text-gray-900 text-xs font-bold px-2 py-0.5 rounded-full">
                                {activeAttributeCount}
                            </span>
                        )}
                    </h3>
                    <div className="space-y-2">
                        {visibleAttributes.map(attrKey => (
                            <div key={attrKey} className="flex items-center">
                                <input type="checkbox" id={attrKey} checked={!!selectedAttributes[attrKey]}
                                    onChange={() => toggleAttribute(attrKey)} className="mr-2 accent-yellow-400" />
                                <label htmlFor={attrKey} className="text-white text-sm cursor-pointer">
                                    {ATTRIBUTE_LABELS[attrKey]}
                                    <span className="opacity-50 text-xs ml-1">({attributeCounts[attrKey] || 0})</span>
                                </label>
                            </div>
                        ))}
                        <button
                            onClick={() => setShowAllAttributes(prev => !prev)}
                            className="mt-2 text-yellow-400 text-xs hover:underline"
                        >
                            {showAllAttributes ? 'Show Less' : `+${Object.keys(ATTRIBUTE_FIELD_MAP).length - PRIMARY_ATTRIBUTES.length} more`}
                        </button>
                    </div>
                    {activeAttributeCount > 0 && (
                        <button onClick={() => setSelectedAttributes({})}
                            className="mt-3 text-yellow-400 hover:text-yellow-300 text-xs underline">
                            Clear features
                        </button>
                    )}
                </div>
            </div>

            {/* Main content */}
            <div className="flex-1 p-1 min-w-0 overflow-y-auto h-screen">
                <div className="fixed top-0 left-64 right-0 z-50">
                    <NavBar />
                </div>
                <div className="flex items-center px-6 py-4 gap-3 mt-16">
                    <div className="flex-1">
                        <SearchComponent
                            onSearch={handleSuggestionSearch}
                            initialSearchTerm={searchValues.term}
                            initialLocation={searchValues.location}
                            onSearchValuesChange={({ searchTerm, locationSearch }) =>
                                setSearchValues({ term: searchTerm, location: locationSearch })
                            }
                        />
                    </div>
                    <button onClick={() => { if (searchValues.term) handleMainSearch(searchValues.term, searchValues.location); }}
                        className="bg-yellow-500 hover:bg-yellow-400 p-2.5 rounded-md h-10 w-10 flex items-center justify-center flex-shrink-0">
                        <svg className="h-5 w-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </button>
                    <select value={sortOption} onChange={e => setSortOption(e.target.value)}
                        className="bg-gray-700 text-white border border-gray-600 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-yellow-400 h-10 flex-shrink-0">
                        <option value="recommended">Recommended</option>
                        <option value="highestRated">Highest Rated</option>
                        <option value="mostReviews">Most Reviews</option>
                    </select>
                </div>

                {showGrid && (
                    <div className="px-4">
                        {/* Results count and per-page selector */}
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-gray-300 text-sm font-medium">
                                Showing{' '}
                                <span className="text-yellow-400 font-bold">
                                    {Math.min((currentPage - 1) * resultsPerPage + 1, filteredRestaurants.length)}
                                    –
                                    {Math.min(currentPage * resultsPerPage, filteredRestaurants.length)}
                                </span>
                                {' '}of{' '}
                                <span className="text-yellow-400 font-bold">{filteredRestaurants.length}</span>
                                {' '}results
                            </span>
                            <div className="flex items-center gap-2">
                                <label className="text-gray-400 text-sm">Per page:</label>
                                <select
                                    value={resultsPerPage}
                                    onChange={e => { setResultsPerPage(Number(e.target.value)); setCurrentPage(1); }}
                                    className="bg-gray-700 text-white text-sm border border-gray-600 rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-yellow-400"
                                >
                                    {RESULTS_PER_PAGE_OPTIONS.map(n => (
                                        <option key={n} value={n}>{n}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Active filter chips */}
                        {anyFilterActive && (
                            <div className="flex flex-wrap gap-2 mb-4 items-center">
                                {selectedState && (
                                    <span className="bg-gray-700 text-yellow-400 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                                        📍 {selectedState}
                                        <button onClick={() => setSelectedState('')} className="hover:text-white ml-1">✕</button>
                                    </span>
                                )}
                                {selectedPrice && (
                                    <span className="bg-gray-700 text-yellow-400 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                                        {selectedPrice} · {PRICE_RANGES.find(p => p.label === selectedPrice)?.description}
                                        <button onClick={() => setSelectedPrice(null)} className="hover:text-white ml-1">✕</button>
                                    </span>
                                )}
                                {selectedCategories.map(cat => (
                                    <span key={cat} className="bg-gray-700 text-yellow-400 text-xs px-2 py-1 rounded-full flex items-center gap-1">
                                        {cat}
                                        <button onClick={() => toggleCategory(cat)} className="hover:text-white ml-1">✕</button>
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredRestaurants
                                .slice((currentPage - 1) * resultsPerPage, currentPage * resultsPerPage)
                                .map((restaurant) => (
                                    <RestaurantCard
                                        key={restaurant.business_id}
                                        restaurant={restaurant}
                                        isFavorite={!!favorites[restaurant.business_id]}
                                        onFavoriteToggle={handleFavoriteToggle}
                                    />
                                ))}

                            {filteredRestaurants.length === 0 && (
                                <div className="col-span-3 text-center text-gray-400 mt-10">
                                    No restaurants match the selected filters.
                                    <button onClick={clearAllFilters}
                                        className="block mx-auto mt-2 text-yellow-400 hover:underline text-sm">
                                        Clear all filters
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Pagination controls */}
                        {filteredRestaurants.length > resultsPerPage && (
                            <div className="flex items-center justify-center gap-3 mt-8 mb-6">
                                <button
                                    onClick={() => { setCurrentPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                    disabled={currentPage === 1}
                                    className="px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed bg-gray-700 text-white hover:bg-gray-600"
                                >
                                    ← Previous
                                </button>

                                <div className="flex items-center gap-1">
                                    {Array.from({ length: Math.ceil(filteredRestaurants.length / resultsPerPage) }, (_, i) => i + 1)
                                        .filter(page => {
                                            const total = Math.ceil(filteredRestaurants.length / resultsPerPage);
                                            if (total <= 7) return true;
                                            if (page === 1 || page === total) return true;
                                            if (Math.abs(page - currentPage) <= 1) return true;
                                            return false;
                                        })
                                        .reduce((acc, page, i, arr) => {
                                            if (i > 0 && page - arr[i - 1] > 1) acc.push('...');
                                            acc.push(page);
                                            return acc;
                                        }, [])
                                        .map((item, i) =>
                                            item === '...' ? (
                                                <span key={`dot-${i}`} className="text-gray-500 px-1">…</span>
                                            ) : (
                                                <button
                                                    key={item}
                                                    onClick={() => { setCurrentPage(item); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                                    className={`w-9 h-9 rounded-md text-sm font-medium transition-colors ${
                                                        currentPage === item
                                                            ? 'bg-yellow-400 text-gray-900'
                                                            : 'bg-gray-700 text-white hover:bg-gray-600'
                                                    }`}
                                                >
                                                    {item}
                                                </button>
                                            )
                                        )}
                                </div>

                                <button
                                    onClick={() => { setCurrentPage(p => Math.min(Math.ceil(filteredRestaurants.length / resultsPerPage), p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                                    disabled={currentPage === Math.ceil(filteredRestaurants.length / resultsPerPage)}
                                    className="px-4 py-2 rounded-md text-sm font-medium transition-colors disabled:opacity-30 disabled:cursor-not-allowed bg-gray-700 text-white hover:bg-gray-600"
                                >
                                    Next →
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {!showGrid && (
                    <div className="text-white text-center mt-10">
                        Enter search terms and click the search button
                    </div>
                )}
            </div>
        </div>
    );
};

export default RestaurantSearch;