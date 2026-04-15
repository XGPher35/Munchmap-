import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix Leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
    iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
    shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

const LocationMap = ({ businessName, lat, lon }) => {
    const [coordinates, setCoordinates] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);


    useEffect(() => {
        if (typeof window !== 'undefined') {
            // Customize popup size
            const style = document.createElement('style');
            style.innerHTML = `
            .leaflet-popup-content-wrapper {
              min-width: 200px;
            }
            .leaflet-popup-content {
              margin: 10px 15px;
              font-size: 16px;
            }
          `;
            document.head.appendChild(style);

            return () => {
                document.head.removeChild(style);
            };
        }
    }, []);

    useEffect(() => {
        if (lat && lon) {
            setLoading(true);
            try {
                // Validate coordinates
                const latitude = parseFloat(lat);
                const longitude = parseFloat(lon);

                if (isNaN(latitude)) throw new Error("Invalid latitude");
                if (isNaN(longitude)) throw new Error("Invalid longitude");

                if (latitude < -90 || latitude > 90) throw new Error("Latitude must be between -90 and 90");
                if (longitude < -180 || longitude > 180) throw new Error("Longitude must be between -180 and 180");

                setCoordinates({ lat: latitude, lon: longitude });
                setError(null);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        } else if (businessName) {
            // Fallback to name search if coordinates not provided
            const fetchCoordinates = async (name) => {
                try {
                    setLoading(true);
                    const response = await fetch(
                        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(name)}&format=jsonv2`
                    );
                    const data = await response.json();

                    if (data.length === 0) {
                        throw new Error("Business not found in OpenStreetMap.");
                    }

                    const businessResult = data.find(item =>
                        item.type === 'shop' || item.class === 'amenity'
                    ) || data[0];

                    const { lat, lon } = businessResult;
                    setCoordinates({ lat: parseFloat(lat), lon: parseFloat(lon) });
                } catch (err) {
                    setError(err.message);
                } finally {
                    setLoading(false);
                }
            };
            fetchCoordinates(businessName);
        }
    }, [businessName, lat, lon]);

    if (loading) return <div className="flex items-center justify-center h-full">Loading map...</div>;
    if (error) return <div className="flex items-center justify-center h-full text-red-500">Error: {error}</div>;
    if (!coordinates) return <div className="flex items-center justify-center h-full">No location data available</div>;

    return (
        <div style={{ height: '400px', width: '100%', position: 'relative' }}> {/* Add position: relative */}
            <MapContainer
                center={[coordinates.lat, coordinates.lon]}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
            >
                <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='© OpenStreetMap'
                />
                <Marker position={[coordinates.lat, coordinates.lon]}>
                    <Popup className="custom-popup">
                        <div style={{ minWidth: '200px', padding: '10px' }}>
                            <b style={{ fontSize: '18px' }}>{businessName || 'Location'}</b>
                        </div>
                    </Popup>
                </Marker>
            </MapContainer>
        </div>
    );
};

export default LocationMap;