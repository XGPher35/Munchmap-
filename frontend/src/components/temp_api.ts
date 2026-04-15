import axios from 'axios';

const API_BASE = 'http://localhost:8000';
const YELP_API_KEY = "s6Og3Mziugkf7JqSc5aFOy4Az2jf3AA16ucHc8Qs4qg_bL1XaiWgxq3z86EV_SNBFMjCJCga9KqXXsg7hFlOtkY"
//process.env.REACT_APP_YELP_API_KEY;

interface RestaurantAttributes {
    business_id?: string;

    accepts_insurance?: boolean | null;
    byob?: boolean | null;
    bike_parking?: boolean | null;
    business_accepts_bitcoin?: boolean | null;
    business_accepts_credit_cards?: boolean | null;
    business_parking_garage?: boolean | null;
    business_parking_lot?: boolean | null;
    business_parking_street?: boolean | null;
    business_parking_valet?: boolean | null;
    business_parking_validated?: boolean | null;
    by_appointment_only?: boolean | null;
    caters?: boolean | null;
    coat_check?: boolean | null;
    dogs_allowed?: boolean | null;
    drive_thru?: boolean | null;
    good_for_dancing?: boolean | null;
    good_for_kids?: boolean | null;
    happy_hour?: boolean | null;
    has_tv?: boolean | null;
    open_24_hours?: boolean | null;
    outdoor_seating?: boolean | null;
    restaurants_counter_service?: boolean | null;
    restaurants_delivery?: boolean | null;
    restaurants_good_for_groups?: boolean | null;
    restaurants_reservations?: boolean | null;
    restaurants_table_service?: boolean | null;
    restaurants_take_out?: boolean | null;
    wheelchair_accessible?: boolean | null;

    // String fields
    alcohol?: string | null;
    byob_corkage?: string | null;
    corkage?: string | null;
    noise_level?: string | null;
    restaurants_attire?: string | null;
    smoking?: string | null;
    wifi?: string | null;

    // JSON fields
    ambience?: any;
    best_nights?: any;
    business_parking?: any;
    dietary_restrictions?: any;
    good_for_meal?: any;
    music?: any;

    // Numeric field
    restaurants_price_range_2?: number | null;

    // Index signature for dynamic access
    [key: string]: any;
}

interface Restaurant {
    business_id: string;
    name: string;
    address: string | null;
    city: string;
    state: string;
    postal_code: string;
    latitude: number;
    longitude: number;
    stars: number;
    review_count: number;
    categories: string;
    hours: {
        monday: string | null;
        tuesday: string | null;
        wednesday: string | null;
        thursday: string | null;
        friday: string | null;
        saturday: string | null;
        sunday: string | null;
    };
    open_all_week: boolean;
    category_count: number;
    full_address: string;
    attributes: RestaurantAttributes;
    photos?: Array<{url: string, uploaded_at: string}>;
}


interface ApiResponse {
    success: boolean;
    count: number;
    restaurants: Restaurant[];
    metadata: {
        unique_categories: string[];
        category_counts: Record<string, number>;
    };
}

export const fetchRestaurants = async (searchTerm = '', includeAttributes = false) => {
    try {
        const response = await axios.get(`${API_BASE}/api/restaurantSearch/`, {
            params: {
                search: searchTerm,
                include_attributes: includeAttributes
            }
        });

        const apiResponse = response.data;

        let restaurants = [];
        if (apiResponse && apiResponse.restaurants) {
            restaurants = Array.isArray(apiResponse.restaurants)
                ? apiResponse.restaurants
                : [apiResponse.restaurants];
        }

        console.log("API Response:", apiResponse);

        return {
            success: Boolean(apiResponse?.success),
            count: Number(apiResponse?.count || 0),
            restaurants: restaurants,
            metadata: apiResponse?.metadata || {},
            attributes: apiResponse?.attributes || {}
        };
    } catch (error) {
        console.error('Error fetching restaurants:', error);
        return {
            success: false,
            count: 0,
            restaurants: [],
            metadata: {
                unique_categories: [],
                category_counts: {}
            },
            attributes: {}
        };
    }
};


export const fetchRestaurantByNameAndAddress = async (name = '', address = '') => {
    try {
        console.log(`CALLING WITH name = ${name} and address = ${address}`)
        const response = await axios.get<ApiResponse>(`${API_BASE}/api/restaurants/${encodeURIComponent(name)}/${encodeURIComponent(address)}/`)

        const data = response.data;
        console.log("Data for restaurant: ", data);

        return data;
    } catch (error) {
        throw error;
    }
};

export const fetchRestaurantPhotos = async (businessId: string) => {
    return { response: "Work in progress" }
};

export const fetchRestaurantEvents = async (businessId: string) => {
    try {
        const response = await axios.get(`${API_BASE}/api/events/${businessId}/`, {
            withCredentials: true
        });
        return { success: true, events: response.data.events };
    } catch (error: any) {
        return { success: false, error: error.response?.data?.error || 'Failed to fetch events' };
    }
};

export const fetchUpcomingEvents = async () => {
    try {
        const response = await axios.get(`${API_BASE}/api/events/upcoming/`, {
            withCredentials: true
        });
        return { success: true, events: response.data.events };
    } catch (error: any) {
        return { success: false, error: error.response?.data?.error || 'Failed to fetch upcoming events' };
    }
};

export const uploadRestaurantEvent = async (formData: FormData) => {
    try {
        const response = await axios.post(`${API_BASE}/api/events/create/`, formData, {
            headers: { 'Content-Type': 'multipart/form-data' },
            withCredentials: true
        });
        return { success: true, event_id: response.data.event_id };
    } catch (error: any) {
        return { success: false, error: error.response?.data?.error || 'Failed to create event' };
    }
};

export const toggleEventInterest = async (eventId: number) => {
    try {
        const response = await axios.post(`${API_BASE}/api/events/${eventId}/toggle_interest/`, {}, {
            withCredentials: true
        });
        return { success: true, interested: response.data.interested, interested_count: response.data.interested_count };
    } catch (error: any) {
        return { success: false, error: error.response?.data?.error || 'Failed to toggle interest' };
    }
};