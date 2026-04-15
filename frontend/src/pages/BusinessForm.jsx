import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from "react-router-dom";
import { MapPin, Clock, Star } from 'lucide-react';
import axios from 'axios';
import TimePicker from 'react-time-picker';
import 'react-time-picker/dist/TimePicker.css';
import 'react-clock/dist/Clock.css';
import LocationPicker from '../components/LocationSelect';
import { useAuth } from '../context/AuthContext.jsx';



export default function BusinessForm() {
    const { user_id: currentUser } = useAuth();


    const navigate = useNavigate();
    const [formData, setFormData] = useState({
        name: '',
        address: '',
        city: '',
        state: '',
        postal_code: '',
        latitude: '',
        longitude: '',
        categories: [],
        hours_monday: '',
        hours_tuesday: '',
        hours_wednesday: '',
        hours_thursday: '',
        hours_friday: '',
        hours_saturday: '',
        hours_sunday: '',
        monday_open: '09:00',
        monday_close: '17:00',
        tuesday_open: '09:00',
        tuesday_close: '17:00',
        wednesday_open: '09:00',
        wednesday_close: '17:00',
        thursday_open: '09:00',
        thursday_close: '17:00',
        friday_open: '09:00',
        friday_close: '17:00',
        saturday_open: '09:00',
        saturday_close: '17:00',
        sunday_open: '09:00',
        sunday_close: '17:00',
        open_all_week: false,
        attributes: {
            alcohol: '',
            noise_level: '',
            wifi: '',
            restaurants_attire: '',
            restaurants_price_range_2: '',
            good_for_kids: null,
            good_for_dancing: null,
            outdoor_seating: null,
            restaurants_delivery: null,
            restaurants_take_out: null,
            restaurants_reservations: null,
            restaurants_good_for_groups: null,
            has_tv: null,
            happy_hour: null,
            bike_parking: null,
            wheelchair_accessible: null,
            caters: null,
            drive_thru: null,
            dogs_allowed: null,
            business_accepts_credit_cards: null,
            coat_check: null,
            open_24_hours: null,
            ambience: { romantic: false, intimate: false, classy: false, hipster: false, divey: false, touristy: false, trendy: false, upscale: false, casual: false },
            good_for_meal: { breakfast: false, brunch: false, lunch: false, dinner: false, latenight: false, dessert: false },
            business_parking: { garage: false, street: false, validated: false, lot: false, valet: false },
            dietary_restrictions: { dairy_free: false, gluten_free: false, vegan: false, kosher: false, halal: false, vegetarian: false },
            best_nights: { monday: false, tuesday: false, wednesday: false, thursday: false, friday: false, saturday: false, sunday: false },
        },
    });

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    const [categorySuggestions, setCategorySuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [categoryInput, setCategoryInput] = useState('');
    // const [timeValue, setTimeValue] = useState('10:00');


    const handleLocationSelect = useCallback((location) => {

        setFormData(prev => ({
            ...prev,
            address: location.address,
            city: location.city,
            state: location.state,
            postal_code: location.postcode,
            latitude: location.latitude,
            longitude: location.longitude
        }));
    }, []);

    const fetchCategories = async (query) => {
        try {
            const response = await axios.get('http://localhost:8000/api/search-categories/', {
                params: { query },
                headers: {
                    'Content-Type': 'application/json',
                },
                withCredentials: false,
            });
            setCategorySuggestions(response.data.categories || []);
        } catch (err) {
            console.error("CORS error details:", err.response);
        }
    };

    // Update the input change handler to maintain comma behavior
    const handleCategoryInputChange = (e) => {
        const value = e.target.value;
        setCategoryInput(value);
        if (value.length > 1) {
            fetchCategories(value);
            setShowSuggestions(true);
        } else {
            setShowSuggestions(false);
        }
    };

    const selectCategory = (category) => {
        if (!formData.categories.includes(category)) {
            setFormData(prev => ({ ...prev, categories: [...prev.categories, category] }));
        }
        setCategoryInput('');
        setShowSuggestions(false);
        setCategorySuggestions([]);
    };

    const handleTimeChange = (day, type, time) => {
        setFormData(prev => {
            const updated = {
                ...prev,
                [`${day}_${type}`]: time
            };

            // Update the combined hours string
            updated[`hours_${day}`] = `${updated[`${day}_open`] || ''} - ${updated[`${day}_close`] || ''}`.trim();

            return updated;
        });
    };

    const handleAttributeChange = (key, value) => {
        setFormData(prev => ({
            ...prev,
            attributes: { ...prev.attributes, [key]: value }
        }));
    };

    const handleAttributeGroupChange = (group, key, value) => {
        setFormData(prev => ({
            ...prev,
            attributes: {
                ...prev.attributes,
                [group]: { ...prev.attributes[group], [key]: value }
            }
        }));
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        if (name === 'open_all_week') {
            setFormData(prev => {
                const updated = {
                    ...prev,
                    open_all_week: checked,
                };

                if (checked) {
                    ['tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].forEach(day => {
                        updated[`${day}_open`] = prev.monday_open;
                        updated[`${day}_close`] = prev.monday_close;
                        updated[`hours_${day}`] = prev.hours_monday;
                    });
                }
                return updated;
            });
        } else {
            setFormData(prev => ({
                ...prev,
                [name]: type === 'checkbox' ? checked : value
            }));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError('');

        try {
            const business_id = Math.random().toString(36).substring(2, 15) +
                Math.random().toString(36).substring(2, 15);

            const category_count = formData.categories.length;

            const formatHours = (open, close) => {
                if (!open || !close) return '';

                const formatTime = (time) => {
                    if (!time) return '';
                    if (time.includes(':')) {
                        const [hours, minutes] = time.split(':');
                        return `${parseInt(hours)}:${parseInt(minutes) || 0}`;
                    }
                    const [timePart, period] = time.split(' ');
                    let [hours, minutes] = timePart.split(':');
                    hours = parseInt(hours);
                    minutes = minutes ? parseInt(minutes) : 0;

                    if (period === 'PM' && hours < 12) hours += 12;
                    if (period === 'AM' && hours === 12) hours = 0;

                    return `${hours}:${minutes}`;
                };

                const formattedOpen = formatTime(open);
                const formattedClose = formatTime(close);

                return formattedOpen && formattedClose ?
                    `${formattedOpen}-${formattedClose}` : '';
            };

            const restaurantData = {
                name: formData.name,
                address: formData.address,
                city: formData.city,
                state: formData.state,
                postal_code: formData.postal_code,
                latitude: formData.latitude,
                longitude: formData.longitude,
                categories: formData.categories.join(', '),
                business_id,
                stars: 0,
                review_count: 0,
                category_count,
                full_address: `${formData.address}, ${formData.city}, ${formData.state} ${formData.postal_code}`,
                open_all_week: formData.open_all_week,
                hours_monday: formatHours(formData.monday_open, formData.monday_close),
                hours_tuesday: formatHours(formData.tuesday_open, formData.tuesday_close),
                hours_wednesday: formatHours(formData.wednesday_open, formData.wednesday_close),
                hours_thursday: formatHours(formData.thursday_open, formData.thursday_close),
                hours_friday: formatHours(formData.friday_open, formData.friday_close),
                hours_saturday: formatHours(formData.saturday_open, formData.saturday_close),
                hours_sunday: formatHours(formData.sunday_open, formData.sunday_close),
                attributes: formData.attributes,
            };

            console.log('Submitting restaurant data:', restaurantData);

            const response = await axios.post('http://localhost:8000/api/add-restaurant/', restaurantData, {
                headers: {
                    'Content-Type': 'application/json',
                }
            });

            if (response.status === 200) {
                navigate(`/businessprofile/${currentUser}`);
            } else {
                throw new Error(response.data.message || 'Failed to add restaurant');
            }
        } catch (err) {
            setError(err.response?.data?.message || err.message || 'An error occurred');
            console.error('Submission error:', err);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-900 p-4 text-white">
            <div className="max-w-4xl mx-auto p-6 bg-slate-700 bg-opacity-70 rounded-lg">
                <h1 className="text-2xl font-bold mb-6 text-yellow-500">Add Your Business</h1>

                {error && <div className="mb-4 p-2 bg-red-500 text-white rounded">{error}</div>}

                <form onSubmit={handleSubmit}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Basic Information */}
                        <div className="space-y-4">
                            <h2 className="text-lg font-semibold flex items-center">
                                <MapPin className="mr-2" /> Basic Information
                            </h2>

                            <div>
                                <label className="block mb-1">Restaurant Name*</label>
                                <input
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    className="w-full p-2 bg-gray-800 rounded"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block mb-1">Location</label>
                                <div className="text-black">
                                    <LocationPicker onLocationSelect={handleLocationSelect} />
                                </div>
                            </div>


                            <div>
                                <label className="block mb-1">Address</label>
                                <input
                                    type="text"
                                    name="address"
                                    value={formData.address}
                                    onChange={handleChange}
                                    className="w-full p-2 bg-gray-800 rounded"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block mb-1">City</label>
                                    <input
                                        type="text"
                                        name="city"
                                        value={formData.city}
                                        onChange={handleChange}
                                        className="w-full p-2 bg-gray-800 rounded"
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1">State</label>
                                    <input
                                        type="text"
                                        name="state"
                                        value={formData.state}
                                        onChange={handleChange}
                                        className="w-full p-2 bg-gray-800 rounded"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block mb-1">Postal Code</label>
                                <input
                                    type="text"
                                    name="postal_code"
                                    value={formData.postal_code}
                                    onChange={handleChange}
                                    className="w-full p-2 bg-gray-800 rounded"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block mb-1">Latitude</label>
                                    <input
                                        type="text"
                                        name="latitude"
                                        value={formData.latitude}
                                        onChange={handleChange}
                                        className="w-full p-2 bg-gray-800 rounded"
                                    />
                                </div>
                                <div>
                                    <label className="block mb-1">Longitude</label>
                                    <input
                                        type="text"
                                        name="longitude"
                                        value={formData.longitude}
                                        onChange={handleChange}
                                        className="w-full p-2 bg-gray-800 rounded"
                                    />
                                </div>
                            </div>
                        </div>
                        {/* Categories and Hours */}
                        <div className="space-y-4">
                            {/* Categories */}
                            <div>
                                <h2 className="text-lg font-semibold flex items-center mb-2">
                                    <Star className="mr-2" /> Categories
                                </h2>
                                <div className="flex flex-wrap gap-2 mb-2">
                                    {formData.categories.map((cat, i) => (
                                        <span key={i} className="bg-yellow-500 text-black text-sm px-2 py-1 rounded-full flex items-center gap-1">
                                            {cat}
                                            <button type="button" onClick={() =>
                                                setFormData(prev => ({ ...prev, categories: prev.categories.filter((_, j) => j !== i) }))
                                            } className="font-bold hover:text-red-700">×</button>
                                        </span>
                                    ))}
                                </div>
                                <div className="relative">
                                    <input
                                        type="text"
                                        value={categoryInput}
                                        onChange={handleCategoryInputChange}
                                        onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                                        className="w-full p-2 bg-gray-800 rounded"
                                        placeholder="Search categories..."
                                    />
                                    {showSuggestions && categorySuggestions.length > 0 && (
                                        <div className="absolute z-10 mt-1 w-full bg-gray-800 rounded max-h-40 overflow-y-auto border border-gray-700">
                                            {categorySuggestions.map((category, index) => (
                                                <div key={index} className="p-2 hover:bg-gray-700 cursor-pointer text-sm"
                                                    onClick={() => selectCategory(category)}>
                                                    {category}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div>
                                <h2 className="text-lg font-semibold flex items-center">
                                    <Clock className="mr-2" /> Opening Hours
                                </h2>

                                <div className="mb-2 flex items-center">
                                    <input
                                        type="checkbox"
                                        name="open_all_week"
                                        checked={formData.open_all_week}
                                        onChange={handleChange}
                                        className="mr-2"
                                        id="open_all_week"
                                    />
                                    <label htmlFor="open_all_week">Same hours all week</label>
                                </div>

                                {/* Always show Monday time pickers */}
                                <div className="mb-4">
                                    <label className="block mb-1">Monday</label>
                                    <div className="flex gap-2 items-center">
                                        <TimePicker
                                            onChange={(time) => handleTimeChange('monday', 'open', time)}
                                            value={formData.monday_open || null}
                                            disableClock={true}
                                            format="h:mm a"
                                            className="bg-gray-800 text-white p-2 rounded"
                                        />
                                        <span>to</span>
                                        <TimePicker
                                            onChange={(time) => handleTimeChange('monday', 'close', time)}
                                            value={formData.monday_close || null}
                                            disableClock={true}
                                            format="h:mm a"
                                            className="bg-gray-800 text-white p-2 rounded"
                                        />
                                    </div>
                                </div>

                                {!formData.open_all_week && (
                                    <div className="space-y-4">
                                        {['tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map(day => (
                                            <div key={day}>
                                                <label className="block mb-1 capitalize">{day}</label>
                                                <div className="flex gap-2 items-center">
                                                    <TimePicker
                                                        onChange={(time) => handleTimeChange(day, 'open', time)}
                                                        value={formData[`${day}_open`] || null}
                                                        disableClock={true}
                                                        format="h:mm a"
                                                        className="bg-gray-800 text-white p-2 rounded"
                                                    />
                                                    <span>to</span>
                                                    <TimePicker
                                                        onChange={(time) => handleTimeChange(day, 'close', time)}
                                                        value={formData[`${day}_close`] || null}
                                                        disableClock={true}
                                                        format="h:mm a"
                                                        className="bg-gray-800 text-white p-2 rounded"
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            {/* Attributes */}
                            <div className="mt-4 space-y-4">
                                <h2 className="text-lg font-semibold">⚙️ Attributes</h2>

                                {/* Select fields */}
                                {[
                                    { label: 'Alcohol', key: 'alcohol', options: ['', 'none', 'beer_and_wine', 'full_bar'] },
                                    { label: 'Noise Level', key: 'noise_level', options: ['', 'quiet', 'average', 'loud', 'very_loud'] },
                                    { label: 'WiFi', key: 'wifi', options: ['', 'no', 'free', 'paid'] },
                                    { label: 'Attire', key: 'restaurants_attire', options: ['', 'casual', 'dressy', 'formal'] },
                                ].map(({ label, key, options }) => (
                                    <div key={key} className="flex items-center justify-between">
                                        <label className="text-sm">{label}</label>
                                        <select value={formData.attributes[key]} onChange={e => handleAttributeChange(key, e.target.value)}
                                            className="bg-gray-800 text-white text-sm p-1 rounded w-36">
                                            {options.map(o => <option key={o} value={o}>{o || '-- select --'}</option>)}
                                        </select>
                                    </div>
                                ))}

                                {/* Price range */}
                                <div className="flex items-center justify-between">
                                    <label className="text-sm">Price Range</label>
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4].map(n => (
                                            <button key={n} type="button"
                                                onClick={() => handleAttributeChange('restaurants_price_range_2', n)}
                                                className={`px-2 py-1 rounded text-sm ${formData.attributes.restaurants_price_range_2 === n ? 'bg-yellow-500 text-black' : 'bg-gray-700'}`}>
                                                {'$'.repeat(n)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Boolean toggles */}
                                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                                    {[
                                        ['Good for Kids', 'good_for_kids'], ['Outdoor Seating', 'outdoor_seating'],
                                        ['Delivery', 'restaurants_delivery'], ['Take Out', 'restaurants_take_out'],
                                        ['Reservations', 'restaurants_reservations'], ['Good for Groups', 'restaurants_good_for_groups'],
                                        ['Has TV', 'has_tv'], ['Happy Hour', 'happy_hour'],
                                        ['Bike Parking', 'bike_parking'], ['Wheelchair Accessible', 'wheelchair_accessible'],
                                        ['Caters', 'caters'], ['Drive Thru', 'drive_thru'],
                                        ['Dogs Allowed', 'dogs_allowed'], ['Credit Cards', 'business_accepts_credit_cards'],
                                        ['Coat Check', 'coat_check'], ['Open 24hrs', 'open_24_hours'],
                                        ['Good for Dancing', 'good_for_dancing'],
                                    ].map(([label, key]) => (
                                        <label key={key} className="flex items-center gap-2 text-sm cursor-pointer">
                                            <input type="checkbox" checked={formData.attributes[key] === true}
                                                onChange={e => handleAttributeChange(key, e.target.checked ? true : null)}
                                                className="accent-yellow-500" />
                                            {label}
                                        </label>
                                    ))}
                                </div>

                                {/* JSON group checkboxes */}
                                {[
                                    { label: 'Ambience', group: 'ambience' },
                                    { label: 'Good For Meal', group: 'good_for_meal' },
                                    { label: 'Parking', group: 'business_parking' },
                                    { label: 'Dietary Restrictions', group: 'dietary_restrictions' },
                                    { label: 'Best Nights', group: 'best_nights' },
                                ].map(({ label, group }) => (
                                    <div key={group}>
                                        <label className="text-sm font-medium text-gray-300 block mb-1">{label}</label>
                                        <div className="flex flex-wrap gap-2">
                                            {Object.keys(formData.attributes[group]).map(k => (
                                                <label key={k} className={`text-xs px-2 py-1 rounded-full cursor-pointer border ${formData.attributes[group][k] ? 'bg-yellow-500 text-black border-yellow-500' : 'border-gray-600 text-gray-300'}`}>
                                                    <input type="checkbox" className="hidden"
                                                        checked={formData.attributes[group][k]}
                                                        onChange={e => handleAttributeGroupChange(group, k, e.target.checked)} />
                                                    {k.replace(/_/g, ' ')}
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="mt-8 flex justify-end">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="bg-yellow-500 text-black px-6 py-2 rounded font-medium hover:bg-yellow-600 transition disabled:opacity-50"
                        >
                            {isSubmitting ? 'Submitting...' : 'Add Business'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}