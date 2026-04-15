// SearchComponent.jsx
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from "react-router-dom";

const usStates = [
    { name: "Alabama", abbr: "AL" },
    { name: "Alaska", abbr: "AK" },
    { name: "Arizona", abbr: "AZ" },
    { name: "Arkansas", abbr: "AR" },
    { name: "California", abbr: "CA" },
    { name: "Colorado", abbr: "CO" },
    { name: "Connecticut", abbr: "CT" },
    { name: "Delaware", abbr: "DE" },
    { name: "Florida", abbr: "FL" },
    { name: "Georgia", abbr: "GA" },
    { name: "Hawaii", abbr: "HI" },
    { name: "Idaho", abbr: "ID" },
    { name: "Illinois", abbr: "IL" },
    { name: "Indiana", abbr: "IN" },
    { name: "Iowa", abbr: "IA" },
    { name: "Kansas", abbr: "KS" },
    { name: "Kentucky", abbr: "KY" },
    { name: "Louisiana", abbr: "LA" },
    { name: "Maine", abbr: "ME" },
    { name: "Maryland", abbr: "MD" },
    { name: "Massachusetts", abbr: "MA" },
    { name: "Michigan", abbr: "MI" },
    { name: "Minnesota", abbr: "MN" },
    { name: "Mississippi", abbr: "MS" },
    { name: "Missouri", abbr: "MO" },
    { name: "Montana", abbr: "MT" },
    { name: "Nebraska", abbr: "NE" },
    { name: "Nevada", abbr: "NV" },
    { name: "New Hampshire", abbr: "NH" },
    { name: "New Jersey", abbr: "NJ" },
    { name: "New Mexico", abbr: "NM" },
    { name: "New York", abbr: "NY" },
    { name: "North Carolina", abbr: "NC" },
    { name: "North Dakota", abbr: "ND" },
    { name: "Ohio", abbr: "OH" },
    { name: "Oklahoma", abbr: "OK" },
    { name: "Oregon", abbr: "OR" },
    { name: "Pennsylvania", abbr: "PA" },
    { name: "Rhode Island", abbr: "RI" },
    { name: "South Carolina", abbr: "SC" },
    { name: "South Dakota", abbr: "SD" },
    { name: "Tennessee", abbr: "TN" },
    { name: "Texas", abbr: "TX" },
    { name: "Utah", abbr: "UT" },
    { name: "Vermont", abbr: "VT" },
    { name: "Virginia", abbr: "VA" },
    { name: "Washington", abbr: "WA" },
    { name: "West Virginia", abbr: "WV" },
    { name: "Wisconsin", abbr: "WI" },
    { name: "Wyoming", abbr: "WY" }
];

const SearchComponent = ({ onSearch, initialSearchTerm = '', initialLocation = '', onSearchValuesChange }) => {
    const [searchTerm, setSearchTerm] = useState(initialSearchTerm);
    const [locationSearch, setLocationSearch] = useState(initialLocation);
    const [showStateDropdown, setShowStateDropdown] = useState(false);
    const [showResults, setShowResults] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);
    const [results, setResults] = useState([]);
    const [apiResponse, setApiResponse] = useState(null);

    const stateRef = useRef(null);
    const searchRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (onSearchValuesChange) {
            onSearchValuesChange({
                searchTerm,
                locationSearch
            });
        }
    }, [searchTerm, locationSearch]);

    // Debounce function
    const debounce = (func, delay) => {
        let timer;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => func.apply(this, args), delay);
        };
    };

    const handleRestaurantClick = (restaurant) => {
        navigate(`/restaurant/${restaurant.business_id}`, {
            state: {
                name: restaurant.name,
                address: restaurant.address,
            }
        });
        setShowResults(false);
    };

    const loadRestaurants = async (term, location = '') => {
        try {
            setIsLoading(true);
            const response = await onSearch(term);
            setApiResponse(response);

            if (response?.success && Array.isArray(response.restaurants)) {
                let filteredResults = response.restaurants;
                if (location.trim() !== '') {
                    filteredResults = filteredResults.filter(
                        restaurant => restaurant.state && restaurant.state.toUpperCase() === location.toUpperCase()
                    );
                }

                const limitedResults = filteredResults.slice(0, 10);
                setResults(limitedResults);
                setShowResults(true);
            } else {
                setError(response?.error || 'No restaurants found');
                setResults([]);
            }
        } catch (err) {
            console.error("Search error:", err);
            setError('Network error occurred');
            setResults([]);
        } finally {
            setIsLoading(false);
        }
    };

    const debouncedSearch = debounce(loadRestaurants, 300);

    useEffect(() => {
        if (searchTerm.trim() !== '') { // Add this condition
            debouncedSearch(searchTerm, locationSearch);
        } else {
            setResults([]);
            setShowResults(false);
        }
    }, [searchTerm, locationSearch]);

    useEffect(() => {
        function handleClickOutside(event) {
            if (stateRef.current && !stateRef.current.contains(event.target)) {
                setShowStateDropdown(false);
            }
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setShowResults(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [stateRef, searchRef]);

    return (
        <div className="relative max-w-3xl mx-auto pt-32 pb-24 px-4">
            <div className="bg-white rounded-lg shadow-xl p-2 flex justify-between mt-20" ref={searchRef}>
                <div className="flex flex-1 justify-between">
                    <div className="flex min-w-0 items-center border-r border-gray-200 px-4 relative" ref={stateRef}>
                        <svg
                            className="h-6 w-6 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                            />
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                        </svg>
                        <div className="relative w-full ml-2">
                            <button
                                type="button"
                                className="flex items-center justify-between w-full border-0 focus:ring-0 focus:outline-none py-1 px-1"
                                onClick={() => setShowStateDropdown(!showStateDropdown)}
                            >
                                <span className="text-gray-700">
                                    {locationSearch ? usStates.find(state => state.abbr === locationSearch)?.name || locationSearch : "Select state"}
                                </span>
                                <svg
                                    className="h-4 w-4 text-gray-500"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </button>

                            {showStateDropdown && (
                                <div className="absolute z-50 w-full mt-1 bg-white shadow-lg max-h-60 rounded-md py-1 overflow-auto">
                                    <div
                                        className="px-3 py-2 hover:bg-gray-100 cursor-pointer text-gray-500"
                                        onClick={() => {
                                            setLocationSearch('');
                                            setShowStateDropdown(false);
                                        }}
                                    >
                                        All States
                                    </div>
                                    {usStates.map(state => (
                                        <div
                                            key={state.abbr}
                                            className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
                                            onClick={() => {
                                                setLocationSearch(state.abbr);
                                                setShowStateDropdown(false);
                                                if (searchTerm) {
                                                    loadRestaurants(searchTerm, state.abbr);
                                                }
                                            }}
                                        >
                                            {state.name} ({state.abbr})
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="min-w-0 flex items-center flex-1 px-4 relative">
                        <input
                            type="text"
                            placeholder="Search For A Restaurant, Cuisines, Food"
                            className="block w-full border-0 focus:ring-0 focus:outline-none"
                            value={searchTerm}
                            onChange={(e) => {
                                setSearchTerm(e.target.value);
                                setShowResults(true);
                            }}
                            onFocus={() => searchTerm && setShowResults(true)}
                        />
                        {showResults && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-white shadow-lg rounded-md z-50 max-h-60 overflow-y-auto">
                                {isLoading ? (
                                    <div className="p-2 text-center">Loading...</div>
                                ) : error ? (
                                    <div className="p-2 text-red-500">{error}</div>
                                ) : results.length > 0 ? (
                                    <>
                                        {results.map((restaurant) => (
                                            <div
                                                key={restaurant.business_id}
                                                className="block p-2 hover:bg-gray-100 border-b cursor-pointer"
                                                onClick={() => handleRestaurantClick(restaurant)}
                                            >
                                                <div>
                                                    <h3 className="font-medium">{restaurant.name}</h3>
                                                    <p className="text-sm text-gray-600">{restaurant.full_address}</p>
                                                    <p className="text-xs text-gray-500 mt-1">
                                                        {restaurant.categories?.split(',').slice(0, 3).join(', ')}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}

                                    </>
                                ) : (
                                    searchTerm && <div className="p-2 text-gray-500">No results found</div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default SearchComponent;