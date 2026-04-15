import { useState, useEffect } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import { Star, Upload, Home, Grid, Menu, MapPin, Clock, Pencil } from 'lucide-react';
import NavBar from "../components/NavBar";
import axios from 'axios';
import { fetchRestaurantEvents, uploadRestaurantEvent } from '../components/temp_api';

// ── helpers ──────────────────────────────────────────────────────────────────

const formatHours = (hoursString) => {
    if (!hoursString || hoursString.toLowerCase() === "nan" || hoursString === "0:0-0:0") return "Closed";
    const parts = hoursString.split('-');
    if (parts.length !== 2) return "Closed";
    const [openTime, closeTime] = parts;
    const fmt = (t) => {
        const [h, m = 0] = t.split(':').map(Number);
        const period = h >= 12 ? 'PM' : 'AM';
        return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
    };
    return `${fmt(openTime)} – ${fmt(closeTime)}`;
};

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

// Flatten attributes object into display-ready chips
const flattenAttributes = (attrs) => {
    if (!attrs) return [];
    const chips = [];

    const clean = (str) =>
        str.replace(/restaurants_|business_/gi, '')
            .replace(/_/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase())
            .trim();

    for (const [key, value] of Object.entries(attrs)) {
        if (value === null || value === undefined || value === '') continue;

        if (typeof value === 'object' && !Array.isArray(value)) {
            for (const [subKey, subVal] of Object.entries(value)) {
                if (subVal === true) chips.push({ label: clean(subKey), group: key });
            }
            continue;
        }
        if (value === true) { chips.push({ label: clean(key), group: 'general' }); continue; }
        if (key === 'restaurants_price_range_2' && typeof value === 'number') {
            chips.push({ label: '$'.repeat(value), group: 'price' }); continue;
        }
        if (typeof value === 'string' && value.trim()) {
            chips.push({ label: `${clean(key)}: ${value.replace(/_/g, ' ')}`, group: 'info' });
        }
    }
    return chips;
};

// ── sub-components ────────────────────────────────────────────────────────────

function StatCard({ label, value, sub, accent }) {
    return (
        <div className="bg-gray-800 rounded-xl p-4 flex flex-col gap-1">
            <span className="text-xs text-gray-400 uppercase tracking-widest">{label}</span>
            <span className={`text-2xl font-bold ${accent || 'text-white'}`}>{value}</span>
            {sub && <span className="text-xs text-gray-500">{sub}</span>}
        </div>
    );
}

function AttributeChips({ attributes }) {
    const [open, setOpen] = useState(false);
    const chips = flattenAttributes(attributes);
    if (!chips.length) return <p className="text-gray-500 text-sm">No attributes listed.</p>;

    const visible = open ? chips : chips.slice(0, 8);

    const groupColor = {
        ambience: 'bg-purple-900 text-purple-200',
        good_for_meal: 'bg-green-900 text-green-200',
        business_parking: 'bg-blue-900 text-blue-200',
        dietary_restrictions: 'bg-orange-900 text-orange-200',
        best_nights: 'bg-pink-900 text-pink-200',
        price: 'bg-yellow-600 text-black',
        info: 'bg-gray-700 text-gray-200',
        general: 'bg-gray-700 text-gray-200',
    };

    return (
        <div>
            <div className="flex flex-wrap gap-2 mt-2">
                {visible.map((c, i) => (
                    <span key={i} className={`text-xs px-2 py-0.5 rounded-full font-medium ${groupColor[c.group] || 'bg-gray-700 text-gray-200'}`}>
                        {c.label}
                    </span>
                ))}
            </div>
            {chips.length > 8 && (
                <button
                    onClick={() => setOpen(!open)}
                    className="mt-2 text-xs text-yellow-400 hover:text-yellow-300 transition-colors"
                >
                    {open ? '▲ Show less' : `▼ Show ${chips.length - 8} more`}
                </button>
            )}
        </div>
    );
}

function HoursGrid({ businessData }) {
    const today = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];
    return (
        <div className="grid grid-cols-1 gap-0.5">
            {DAYS.map(day => {
                const raw = businessData[`hours_${day}`];
                const formatted = formatHours(raw);
                const isToday = day === today;
                return (
                    <div key={day} className={`flex justify-between text-sm py-1 px-2 rounded ${isToday ? 'bg-yellow-500 bg-opacity-10 text-yellow-400' : 'text-gray-300'}`}>
                        <span className={`capitalize font-medium w-24 ${isToday ? 'text-yellow-400' : 'text-gray-400'}`}>{day}</span>
                        <span>{formatted}</span>
                    </div>
                );
            })}
        </div>
    );
}

function ReviewCard({ review }) {
    return (
        <div className="bg-gray-800 rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-yellow-500 flex items-center justify-center text-black font-bold text-sm flex-shrink-0">
                    {review.user_name?.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-white font-semibold text-sm truncate">{review.user_name}</p>
                    <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                            <Star key={i} size={12} className={i < Math.floor(review.stars) ? 'fill-yellow-500 text-yellow-500' : 'text-gray-600'} />
                        ))}
                        <span className="text-gray-500 text-xs ml-1">{new Date(review.date).toLocaleDateString()}</span>
                    </div>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full flex-shrink-0 ${review.sentiment >= 0.5 ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
                    {review.sentiment >= 0.5 ? '😊 Positive' : '😞 Negative'}
                </span>
            </div>
            <p className="text-gray-300 text-sm leading-relaxed line-clamp-4">{review.text}</p>
            <div className="flex gap-4 text-xs text-gray-500 border-t border-gray-700 pt-2 mt-auto">
                <span>👍 {review.useful ?? 0} useful</span>
                <span>😂 {review.funny ?? 0} funny</span>
                <span>😎 {review.cool ?? 0} cool</span>
            </div>
        </div>
    );
}

function PhotoCarousel({ photos, BASE_URL, onDelete }) {
    const [idx, setIdx] = useState(0);
    if (!photos?.length) return null;

    return (
        <div className="bg-gray-800 rounded-2xl p-5">
            <h2 className="text-yellow-400 text-sm font-semibold uppercase tracking-wider mb-3">
                📷 Photos ({photos.length})
            </h2>
            <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-900">
                <img
                    src={`${BASE_URL}${photos[idx].url}`}
                    alt={`Photo ${idx + 1}`}
                    className="w-full h-full object-cover"
                />
                <button
                    onClick={() => onDelete(photos[idx].url)}
                    className="absolute top-2 right-2 bg-red-600 text-white text-xs w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500"
                >✕</button>
                {photos.length > 1 && <>
                    <button
                        onClick={() => setIdx(i => Math.max(i - 1, 0))}
                        disabled={idx === 0}
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30 hover:bg-opacity-80"
                    >‹</button>
                    <button
                        onClick={() => setIdx(i => Math.min(i + 1, photos.length - 1))}
                        disabled={idx === photos.length - 1}
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30 hover:bg-opacity-80"
                    >›</button>
                </>}
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                    {photos.map((_, i) => (
                        <button key={i} onClick={() => setIdx(i)}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${i === idx ? 'bg-yellow-400 w-4' : 'bg-white bg-opacity-60'}`}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

// ── main component ────────────────────────────────────────────────────────────

export default function RestaurantDashboard() {
    const [activeTab, setActiveTab] = useState('positive');
    const [businessData, setBusinessData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [reviewIndex, setReviewIndex] = useState(0);
    const [photoIdx, setPhotoIdx] = useState(0);

    const [events, setEvents] = useState([]);
    const [eventForm, setEventForm] = useState({ title: '', description: '', date: '', time: '', picture: null });
    const [uploadingEvent, setUploadingEvent] = useState(false);

    const { user_id } = useParams();
    const navigate = useNavigate();
    const BASE_URL = 'http://localhost:8000';

    useEffect(() => {
        if (!user_id) { setError("No business ID provided"); setLoading(false); return; }
        axios.get(`${BASE_URL}/api/businessdashboard/${user_id}`, { withCredentials: true })
            .then((r) => {
                console.log("Business Data:", r.data);
                setBusinessData(r.data);
            })
            .catch(e => setError(e.response?.data?.message || e.message))
            .finally(() => setLoading(false));

    }, [user_id]);

    // reset carousel index when tab changes
    useEffect(() => setReviewIndex(0), [activeTab]);

    useEffect(() => {
        if (!businessData?.business_id) return;
        fetchRestaurantEvents(businessData.business_id).then(res => {
            if (res.success) setEvents(res.events);
        });
    }, [businessData?.business_id]);

    const handleFileChange = (e) => setSelectedFiles(Array.from(e.target.files));

    const handleEventFileChange = (e) => {
        if (e.target.files && e.target.files[0]) {
            setEventForm({ ...eventForm, picture: e.target.files[0] });
        }
    };

    const handleEventSubmit = async (e) => {
        e.preventDefault();
        if (!businessData?.business_id) return;
        setUploadingEvent(true);
        const formData = new FormData();
        formData.append('business_id', businessData.business_id);
        formData.append('title', eventForm.title);
        formData.append('description', eventForm.description);
        formData.append('date', eventForm.date);
        formData.append('time', eventForm.time);
        if (eventForm.picture) {
            formData.append('picture', eventForm.picture);
        }

        const res = await uploadRestaurantEvent(formData);
        if (res.success) {
            // Refetch events
            const updated = await fetchRestaurantEvents(businessData.business_id);
            if (updated.success) setEvents(updated.events);
            // Reset form
            setEventForm({ title: '', description: '', date: '', time: '', picture: null });
        } else {
            console.error('Failed to upload event:', res.error);
        }
        setUploadingEvent(false);
    };

    const handleUpload = async () => {
        if (!selectedFiles.length || !businessData?.business_id) return;
        setUploading(true);
        try {
            const formData = new FormData();
            formData.append('business_id', businessData.business_id);
            selectedFiles.forEach(f => formData.append('photos', f));
            const r = await axios.post(`${BASE_URL}/api/upload-photos/`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' }, withCredentials: true
            });
            if (r.data.success) {
                setBusinessData(prev => ({ ...prev, photos: [...prev.photos, ...r.data.new_photos] }));
                setSelectedFiles([]);
            }
        } catch (e) { console.error(e); }
        finally { setUploading(false); }
    };

    const handleDeletePhoto = async (photoUrl) => {
        try {
            await axios.post(`${BASE_URL}/api/delete-photo/`,
                { url: photoUrl },
                { withCredentials: true }
            );
            const updatedPhotos = businessData.photos.filter(p => p.url !== photoUrl);

            setBusinessData(prev => ({
                ...prev,
                photos: updatedPhotos
            }));

            setPhotoIdx(i => Math.min(i, updatedPhotos.length - 1));

        } catch (e) { console.error(e); }
    };

    if (loading) return <Shell><div className="flex justify-center items-center h-64 text-gray-400">Loading…</div></Shell>;
    if (error) return <Shell><div className="flex justify-center items-center h-64 text-red-400">Error: {error}</div></Shell>;
    if (!businessData) return <Shell><div className="flex justify-center items-center h-64 text-gray-400">No data found.</div></Shell>;

    const allReviews = businessData.reviews ?? [];
    const positiveReviews = allReviews.filter(r => r.sentiment >= 0.5);
    const negativeReviews = allReviews.filter(r => r.sentiment < 0.5);
    const shownReviews = activeTab === 'positive' ? positiveReviews : negativeReviews;

    const avgSentiment = allReviews.length
        ? (allReviews.reduce((a, r) => a + (r.sentiment ?? 0), 0) / allReviews.length * 100).toFixed(0)
        : '—';

    const categories = businessData.categories?.split(',').map(c => c.trim()).filter(Boolean) ?? [];

    return (
        <Shell>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* ── LEFT PANEL ── */}
                <div className="flex flex-col gap-4">

                    {/* Identity card */}
                    <div className="bg-gray-800 rounded-2xl p-5 flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h1 className="text-white text-2xl font-bold leading-tight">{businessData.name}</h1>
                                <p className="text-gray-400 text-sm flex items-center gap-1 mt-1">
                                    <MapPin size={13} /> {businessData.full_address}
                                </p>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                                <div className="flex items-center gap-1 bg-yellow-500 text-black text-sm font-bold px-2 py-1 rounded-lg">
                                    <Star size={13} className="fill-black" />
                                    {businessData.stars?.toFixed(1)}
                                </div>
                                <button
                                    onClick={() => navigate(`/businessprofile/${user_id}/edit`)}
                                    className="flex items-center gap-1 text-xs text-gray-400 hover:text-yellow-400 transition-colors"
                                >
                                    <Pencil size={12} /> Edit info
                                </button>
                            </div>
                        </div>

                        {/* Categories */}
                        <div className="flex flex-wrap gap-1.5">
                            {categories.map((c, i) => (
                                <span key={i} className="text-xs bg-gray-700 text-gray-300 px-2 py-0.5 rounded-full">{c}</span>
                            ))}
                        </div>
                        {/* Photos carousel */}
                        {businessData.photos?.length > 0 && (
                            <div className="relative aspect-video rounded-xl overflow-hidden bg-gray-900">
                                <img
                                    src={`${BASE_URL}${businessData.photos[photoIdx]?.url}`}
                                    alt={`Photo ${photoIdx + 1}`}
                                    className="w-full h-full object-cover"
                                />
                                <button
                                    onClick={() => handleDeletePhoto(businessData.photos[photoIdx].url)}
                                    className="absolute top-2 right-2 bg-red-600 text-white text-xs w-6 h-6 rounded-full flex items-center justify-center hover:bg-red-500"
                                >✕</button>
                                {businessData.photos.length > 1 && <>
                                    <button
                                        onClick={() => setPhotoIdx(i => Math.max(i - 1, 0))}
                                        disabled={photoIdx === 0}
                                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30 hover:bg-opacity-80"
                                    >‹</button>
                                    <button
                                        onClick={() => setPhotoIdx(i => Math.min(i + 1, businessData.photos.length - 1))}
                                        disabled={photoIdx === businessData.photos.length - 1}
                                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black bg-opacity-50 text-white w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30 hover:bg-opacity-80"
                                    >›</button>
                                </>}
                                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                                    {businessData.photos.map((_, i) => (
                                        <button key={i} onClick={() => setPhotoIdx(i)}
                                            className={`w-1.5 h-1.5 rounded-full transition-all ${i === photoIdx ? 'bg-yellow-400 w-4' : 'bg-white bg-opacity-60'}`}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Photo upload */}
                        <div className="border-t border-gray-700 pt-3">
                            <label className="flex items-center justify-center gap-2 bg-yellow-500 text-black text-sm font-semibold px-4 py-2 rounded-lg cursor-pointer hover:bg-yellow-400 transition-colors">
                                <Upload size={15} /> Upload Photos
                                <input type="file" multiple accept="image/*" onChange={handleFileChange} className="hidden" />
                            </label>
                            {selectedFiles.length > 0 && (
                                <div className="mt-2 flex items-center gap-2">
                                    <span className="text-gray-400 text-xs">{selectedFiles.length} file(s)</span>
                                    <button onClick={handleUpload} disabled={uploading}
                                        className="text-xs bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-500 disabled:opacity-50">
                                        {uploading ? 'Uploading…' : 'Confirm'}
                                    </button>
                                    <button onClick={() => setSelectedFiles([])}
                                        className="text-xs bg-gray-700 text-white px-3 py-1 rounded-lg hover:bg-gray-600">
                                        Cancel
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Hours */}
                    <div className="bg-gray-800 rounded-2xl p-5">
                        <h2 className="text-yellow-400 text-sm font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                            <Clock size={14} /> Opening Hours
                        </h2>
                        <HoursGrid businessData={businessData} />
                    </div>

                    {/* Attributes */}
                    <div className="bg-gray-800 rounded-2xl p-5">
                        <h2 className="text-yellow-400 text-sm font-semibold uppercase tracking-wider mb-1 flex items-center gap-2">
                            ⚙️ Attributes
                        </h2>
                        <AttributeChips attributes={businessData.attributes} />
                    </div>

                    {/* Nav + Boost */}
                    <div className="bg-gray-800 rounded-2xl p-5 flex flex-col gap-3">
                        <NavItem icon={<Home size={17} />} label="Home" onClick={() => navigate('/')} />
                        <NavItem icon={<Grid size={17} />} label="Dashboard" active />
                        <NavItem icon={<Menu size={17} />} label="Menu" />
                        <button
                            onClick={() => navigate('/payment')}
                            className="mt-2 w-full bg-yellow-500 text-black font-bold py-2 rounded-xl hover:bg-yellow-400 transition-colors text-sm"
                        >
                            🚀 Boost Your Business
                        </button>
                    </div>
                </div>

                {/* ── RIGHT PANEL ── */}
                <div className="lg:col-span-2 flex flex-col gap-4">

                    {/* Stats row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <StatCard label="Rating" value={businessData.stars?.toFixed(1)} sub={`${businessData.review_count} reviews`} accent="text-yellow-400" />
                        <StatCard label="Reviews" value={businessData.review_count ?? 0} />
                        <StatCard label="Positive %" value={`${avgSentiment}%`} accent="text-green-400" />
                        <StatCard label="Peak Hour" value={businessData.peak_hour || '—'} sub="busiest time" />
                    </div>

                    {/* Sentiment bar */}
                    <div className="bg-gray-800 rounded-2xl p-5">
                        <div className="flex justify-between text-sm text-gray-400 mb-2">
                            <span>😊 Positive ({positiveReviews.length})</span>
                            <span>😞 Negative ({negativeReviews.length})</span>
                        </div>
                        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-gradient-to-r from-green-500 to-yellow-400 rounded-full transition-all duration-700"
                                style={{ width: allReviews.length ? `${(positiveReviews.length / allReviews.length) * 100}%` : '0%' }}
                            />
                        </div>
                    </div>

                    {/* Reviews carousel */}
                    <div className="bg-gray-800 rounded-2xl p-5 flex-1">
                        {/* Tabs */}
                        <div className="flex gap-1 mb-5 bg-gray-900 rounded-xl p-1 w-fit">
                            {[
                                { key: 'positive', label: `Positive (${positiveReviews.length})` },
                                { key: 'negative', label: `Negative (${negativeReviews.length})` },
                                { key: 'events', label: `Events (${events.length})` },
                            ].map(t => (
                                <button
                                    key={t.key}
                                    onClick={() => setActiveTab(t.key)}
                                    className={`text-sm px-4 py-1.5 rounded-lg font-medium transition-colors ${activeTab === t.key ? 'bg-yellow-500 text-black' : 'text-gray-400 hover:text-white'}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>

                        {activeTab === 'events' ? (
                            <div className="flex flex-col gap-6">
                                {/* Create Event Form */}
                                <div className="bg-gray-700 p-4 rounded-xl">
                                    <h3 className="text-yellow-400 font-bold mb-3">Create New Event</h3>
                                    <form onSubmit={handleEventSubmit} className="flex flex-col gap-3">
                                        <input type="text" placeholder="Event Title" required className="bg-gray-800 p-2 rounded text-sm text-white" value={eventForm.title} onChange={e => setEventForm({...eventForm, title: e.target.value})} />
                                        <textarea placeholder="Description" className="bg-gray-800 p-2 rounded text-sm text-white" value={eventForm.description} onChange={e => setEventForm({...eventForm, description: e.target.value})}></textarea>
                                        <div className="flex gap-3">
                                            <input type="date" required className="bg-gray-800 p-2 rounded text-sm text-white flex-1" value={eventForm.date} onChange={e => setEventForm({...eventForm, date: e.target.value})} />
                                            <input type="time" required className="bg-gray-800 p-2 rounded text-sm text-white flex-1" value={eventForm.time} onChange={e => setEventForm({...eventForm, time: e.target.value})} />
                                        </div>
                                        <input type="file" accept="image/*" onChange={handleEventFileChange} className="text-sm text-gray-400" />
                                        <button type="submit" disabled={uploadingEvent} className="bg-yellow-500 text-black font-bold py-2 rounded mt-2 hover:bg-yellow-400 disabled:opacity-50">
                                            {uploadingEvent ? 'Creating...' : 'Create Event'}
                                        </button>
                                    </form>
                                </div>

                                {/* List Events */}
                                <div className="flex flex-col gap-4">
                                    <h3 className="text-white font-bold">Existing Events</h3>
                                    {events.length === 0 ? (
                                        <p className="text-gray-500 text-sm">No events created yet.</p>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {events.map((ev, i) => (
                                                <div key={i} className="bg-gray-800 border border-gray-700 rounded-lg p-3 flex flex-col gap-2">
                                                    {ev.picture && <img src={`${BASE_URL}${ev.picture}`} alt={ev.title} className="w-full h-32 object-cover rounded" />}
                                                    <h4 className="font-bold text-yellow-400">{ev.title}</h4>
                                                    <p className="text-xs text-gray-400">{new Date(ev.date).toLocaleDateString()} at {ev.time}</p>
                                                    <p className="text-sm text-gray-300 line-clamp-2">{ev.description}</p>
                                                    <p className="text-xs text-green-400 mt-2">⭐ {ev.interested_count} people interested</p>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : shownReviews.length === 0 ? (
                            <p className="text-gray-500 text-sm text-center py-8">No {activeTab} reviews yet.</p>
                        ) : (
                            <div>
                                {/* Carousel */}
                                <div className="overflow-hidden rounded-xl">
                                    <div
                                        className="flex transition-transform duration-300 ease-in-out"
                                        style={{ transform: `translateX(-${reviewIndex * 100}%)` }}
                                    >
                                        {shownReviews.map(review => (
                                            <div key={review.review_id} className="min-w-full">
                                                <ReviewCard review={review} />
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Carousel controls */}
                                <div className="flex items-center justify-between mt-4">
                                    <button
                                        onClick={() => setReviewIndex(i => Math.max(i - 1, 0))}
                                        disabled={reviewIndex === 0}
                                        className="px-4 py-2 bg-gray-700 rounded-full text-white disabled:opacity-30 hover:bg-gray-600 transition-colors text-sm"
                                    >← Prev</button>
                                    <span className="text-sm text-gray-500">
                                        {reviewIndex + 1} / {shownReviews.length}
                                    </span>
                                    <button
                                        onClick={() => setReviewIndex(i => Math.min(i + 1, shownReviews.length - 1))}
                                        disabled={reviewIndex === shownReviews.length - 1}
                                        className="px-4 py-2 bg-gray-700 rounded-full text-white disabled:opacity-30 hover:bg-gray-600 transition-colors text-sm"
                                    >Next →</button>
                                </div>

                                {/* Dot indicators */}
                                <div className="flex justify-center gap-1.5 mt-3">
                                    {shownReviews.map((_, i) => (
                                        <button
                                            key={i}
                                            onClick={() => setReviewIndex(i)}
                                            className={`w-1.5 h-1.5 rounded-full transition-all ${i === reviewIndex ? 'bg-yellow-400 w-4' : 'bg-gray-600'}`}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Shell>
    );
}

// ── layout wrappers ───────────────────────────────────────────────────────────

function Shell({ children }) {
    return (
        <div className="min-h-screen bg-gray-900 text-white">
            <div className="px-6 pt-4 pb-2"><NavBar /></div>
            <div className="max-w-7xl mx-auto px-4 pb-12 pt-20">{children}</div>
        </div>
    );
}

function NavItem({ icon, label, active, onClick }) {
    return (
        <button
            onClick={onClick}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg w-full text-sm font-medium transition-colors ${active ? 'bg-yellow-500 text-black' : 'text-gray-400 hover:text-white hover:bg-gray-700'}`}
        >
            {icon} {label}
        </button>
    );
}