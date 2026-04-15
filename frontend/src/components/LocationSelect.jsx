import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Search } from 'lucide-react';

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});



const LocationPicker = ({ onLocationSelect }) => {
    const [position, setPosition] = useState(null);
    const [address, setAddress] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [isFullscreen, setIsFullscreen] = useState(false);

    // 3. Add these functions to toggle fullscreen mode
    const openFullscreen = () => setIsFullscreen(true);
    const closeFullscreen = () => setIsFullscreen(false);


    // Component to handle map updates
    const MapController = ({ position }) => {
        const map = useMap();

        useEffect(() => {
            if (position) {
                map.flyTo(position, 13);
            }
        }, [map, position]);

        return null;
    };

    // Component to handle map click events
    const LocationMarker = ({ position, setPosition, setAddress }) => {
        const map = useMap();

        useEffect(() => {
            map.on('click', (e) => {
                const { lat, lng } = e.latlng;
                setPosition({ lat, lng });

                // Get address details
                fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`)
                    .then(data => {
                        const address = {
                            address: data.address?.road ? `${data.address.house_number || ''} ${data.address.road}`.trim() : '',
                            city: data.address?.city || data.address?.town || data.address?.village || '',
                            state: data.address?.state || '',
                            country: data.address?.country || '',
                            postcode: data.address?.postcode || '',
                            latitude: lat,
                            longitude: lng
                        };
                        setAddress(address);
                    })
            });

            return () => {
                map.off('click');
            };
        }, [map, setPosition, setAddress]);

        return position === null ? null : (
            <Marker position={position}>
                <Popup>Selected Location</Popup>
            </Marker>
        );
    };


    useEffect(() => {
        const handleClickOutside = (event) => {
            const dropdown = document.getElementById('search-dropdown');
            if (dropdown && !dropdown.contains(event.target)) {
                setSearchResults([]);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    useEffect(() => {
        if (address && onLocationSelect) {
            onLocationSelect(address);
        }
    }, [address, onLocationSelect]);

    // Handle search submission
    const handleSearch = () => {
        if (!searchQuery.trim()) return;

        setLoading(true);
        setError(null);

        fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`)
            .then(response => response.json())
            .then(data => {
                setSearchResults(data);
                setLoading(false);

                if (data.length === 0) {
                    setError('No results found');
                }
            })
            .catch(error => {
                console.error('Error searching for location:', error);
                setLoading(false);
                setError('Error searching for location');
            });
    };


    // Select a search result
    const selectSearchResult = (result) => {
        const newPosition = { lat: parseFloat(result.lat), lng: parseFloat(result.lon) };
        setPosition(newPosition);

        // Get detailed address information
        fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${newPosition.lat}&lon=${newPosition.lng}`)
            .then(response => response.json())
            .then(data => {
                const address = {
                    address: data.address?.road ? `${data.address.house_number || ''} ${data.address.road}`.trim() : '',
                    city: data.address?.city || data.address?.town || data.address?.village || '',
                    state: data.address?.state || '',
                    country: data.address?.country || '',
                    postcode: data.address?.postcode || '',
                    latitude: newPosition.lat,
                    longitude: newPosition.lng
                };
                setAddress(address);
                setSearchResults([]);
            });
    };

    // Handle key press for search input
    const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            handleSearch();
        }
    };

    const defaultPosition = { lat: 39.9526, lng: -75.1652 }; // Philadelphia coordinates

    return (
        <div className="location-picker">
            {/* Search input */}
            <div className="mb-4 relative z-[1050]">
                <div className="flex items-center">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Search for a location..."
                        className="flex-grow p-2 border rounded-l focus:outline-none"
                    />
                    <button
                        onClick={handleSearch}
                        type="button"
                        className="bg-blue-500 text-white p-2 rounded-r hover:bg-blue-600 flex items-center"
                    >
                        <Search size={20} />
                        <span className="ml-1">Search</span>
                    </button>
                </div>

                {/* Search results dropdown */}
                {searchResults.length > 0 && (
                    <div
                        id="search-dropdown"
                        className="mt-2 border rounded bg-white absolute z-50 w-full shadow-lg"
                    >
                        {searchResults.map((result, index) => (
                            <div
                                key={index}
                                className="p-2 hover:bg-gray-100 cursor-pointer border-b last:border-b-0"
                                onClick={() => selectSearchResult(result)}
                            >
                                {result.display_name}
                            </div>
                        ))}
                    </div>
                )}

                {loading && <div className="mt-2 text-gray-600">Searching...</div>}
                {error && <div className="mt-2 text-red-500">{error}</div>}
            </div>

            {/* Map container */}
            <>
                {/* Compact map container */}
                <div style={{ height: '250px', width: '100%', position: 'relative' }} className="mb-2">
                    <button
                        onClick={(e) => {
                            e.preventDefault();  // Prevent default action
                            e.stopPropagation(); // Stop event bubbling
                            openFullscreen();    // Call your function
                        }}
                        type="button"  // Explicitly set button type to prevent form submission
                        className="absolute top-2 right-2 z-10 bg-white p-1 rounded shadow"
                        style={{ zIndex: 1000 }}
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path>
                        </svg>
                    </button>
                    <MapContainer
                        center={defaultPosition}
                        zoom={13}
                        style={{ height: '100%', width: '100%' }}
                    >
                        <TileLayer
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        />
                        <LocationMarker
                            position={position}
                            setPosition={setPosition}
                            setAddress={setAddress}
                        />
                        <MapController position={position} />
                    </MapContainer>
                </div>

                {/* Fullscreen modal */}
                {isFullscreen && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
                        style={{ zIndex: 1050 }}>
                        <div className="bg-white p-4 rounded-lg w-11/12 h-5/6">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold">Select Location</h3>
                                <button
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        closeFullscreen();
                                    }}
                                    type="button"
                                    className="p-1"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none"
                                        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <line x1="18" y1="6" x2="6" y2="18"></line>
                                        <line x1="6" y1="6" x2="18" y2="18"></line>
                                    </svg>
                                </button>
                            </div>
                            <div style={{ height: 'calc(100% - 60px)', width: '100%' }}>
                                <MapContainer
                                    center={position || defaultPosition}
                                    zoom={13}
                                    style={{ height: '100%', width: '100%' }}
                                >
                                    <TileLayer
                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    />
                                    <LocationMarker
                                        position={position}
                                        setPosition={setPosition}
                                        setAddress={setAddress}
                                    />
                                    <MapController position={position} />
                                </MapContainer>
                            </div>
                        </div>
                    </div>
                )}
            </>


        </div>
    );
};

export default LocationPicker;