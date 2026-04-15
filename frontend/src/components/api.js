import axios from "axios";
// import { Aperture } from "lucide-react";

const API_URL = "http://localhost:8000";

axios.defaults.withCredentials = true;

export const getAuthToken = () => {
  return localStorage.getItem("authToken");
};

export const removeAuthToken = () => {
  localStorage.removeItem("authToken");
};

export const setAuthToken = (token) => {
  localStorage.setItem("authToken", token);
};

export const signup = async (username, password, email, is_business) => {
  try {
    alert("Signed up successfully!");
    console.log("signup data", username, password, email, is_business);

    const response = await axios.post(`${API_URL}/signup/`, {
      username,
      password,
      email,
      is_business,
    });
    return response.data;
  } catch (error) {
    console.error("Error signing up:", error);
    throw error;
  }
};

export const loginAPI = async (username, password, is_business) => {
  try {
    const response = await axios.post(`${API_URL}/login/`, {
      username,
      password,
      is_business,
    });

    console.log("Login response received:", response);

    if (response.data.token) {
      const token = response.data.token;
      console.log("Token received:", token);
      localStorage.setItem("authToken", token);
      return response.data;
    } else {
      throw new Error("No token received from server");
    }
  } catch (error) {

    //console.error("Error logging in:", error); too long
    if (error.response && error.response.data && error.response.data.error) {
      throw new Error(error.response.data.error);
    } else {
      throw new Error("An unknown error occurred while logging in.");
    }
  }
};

export const logout = async () => {
  try {
    const response = await axios.post(`${API_URL}/logout/`);
    return response.data;
  } catch (error) {
    console.error("Error logging out:", error);
    throw error;
  }
};

/*
export const updateRestaurant = async (restaurant) => {
  try {
    const authToken = getAuthToken(); // Get authentication token
    const response = await axios.put(
      `${Aperture_URL}/api/restaurants/${restaurant.id}`,
      restaurant,
      {
        headers: {
          Authorization: `Bearer ${authToken}`, // Add auth header
          "Content-Type": "application/json",
        },
      }
    );

    return response.data;
  } catch (error) {
    console.error("Failed to update restaurant:", error);
    throw new Error("Failed to update restaurant");
  }
};
*/

export const resetPassword = async (email) => {
  try {
    const response = await axios.post(`${API_URL}/password-reset/`, {
      email,
    });
    return response.data;
  } catch (error) {
    throw error
  }
};

export const confirmPasswordReset = async (uid, token, newPassword) => {
  try {
    const response = await axios.post(
      `${API_URL}/password-reset-confirm/${uid}/${token}/`,
      {
        new_password: newPassword,
      }
    );
    return response.data;
  } catch (error) {
    throw new Error(
      error.response?.data?.error ||
      "Something went wrong confirming your password reset."
    );
  }
};

export const checkAuthStatus = async () => {
  try {
    const response = await axios.get(`${API_URL}/auth/`, {
      withCredentials: true
    });
    console.log("Auth data received: ", response.data)
    return response.data;
  } catch (error) {
    console.error('Error checking auth status:', error);
    return { isLoggedIn: false };
  }
};


export const fetchRecommendations = async (selectedCategories) => {
  try {
    console.log("Received this rn: ", selectedCategories)
    const response = await axios.post(`${API_URL}/api/recommendations/`, {
      categories: selectedCategories
    }, {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getAuthToken()}`
      }
    });

    console.log("Recommendations API Response:", response.data);
    return response.data.restaurants;

  } catch (error) {
    console.error('Error fetching recommendations:', error.response?.data || error.message);
    throw error;
  }
};


export const fetchSelectedCategories = async () => {
  try {
    const response = await axios.get(`${API_URL}/getselectedcategories/`);

    const userPreferences = response.data.user_restaurant_preferences;

    const formattedCategories = userPreferences.map(pref => ({
      userId: pref.user_id,
      username: pref.username,
      selectedCategories: pref.selected_categories,
      timestamp: pref.timestamp,
    }));

    // console.log("Formatted Categories Data:", formattedCategories);

    return formattedCategories;

  } catch (error) {
    console.error('Error fetching selected categories:', error.response?.data || error.message);
    throw error;
  }
};

export const fetchFavorites = async (username) => {
  if (!username) return {};

  const res = await fetch(`http://localhost:8000/api/user_favorites/${username}/`, {
    credentials: 'include'
  });

  if (!res.ok) {
    throw new Error('Failed to fetch favorites');
  }

  const data = await res.json();

  const favMap = {};
  data.favorites.forEach(item => {
    favMap[item.business_id] = true;
  });

  return favMap;
};