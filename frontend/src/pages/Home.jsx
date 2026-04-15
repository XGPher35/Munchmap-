import React from 'react';
import { useNavigate, Link, useLocation } from "react-router-dom";
import { useState, useRef, useEffect } from 'react';
import NavBar from "../components/NavBar";
import SearchComponent from "../components/SearchComponent";
import { fetchRestaurants, fetchUpcomingEvents, toggleEventInterest } from '../components/temp_api';
import { fetchRecommendations, fetchFavorites } from "../components/api";
import RestaurantCard from '../components/RestaurantCard';
import { useAuth } from '../context/AuthContext.jsx';

function HomePage() {
  const { username } = useAuth();

  const [recommendedRestaurants, setRecommendedRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [favorites, setFavorites] = useState({});

  // Events
  const [upcomingEvents, setUpcomingEvents] = useState([]);

  // Distance-Based
  const [nearbyRestaurants, setNearbyRestaurants] = useState([]);
  const [nearbySlide, setNearbySlide] = useState(0);
  const [userCoords, setUserCoords] = useState(null);

  // Underrated
  const [underratedRestaurants, setUnderratedRestaurants] = useState([]);
  const [underratedSlide, setUnderratedSlide] = useState(0);


  // Weather-Based
  const [weatherRestaurants, setWeatherRestaurants] = useState([]);
  const [weatherSlide, setWeatherSlide] = useState(0);
  const [weatherLabel, setWeatherLabel] = useState('');

  // Personalized Nearby
  const [personalizedNearbyRestaurants, setPersonalizedNearbyRestaurants] = useState([]);
  const [personalizedNearbySlide, setPersonalizedNearbySlide] = useState(0);
  const [isPersonalized, setIsPersonalized] = useState(false);

  const stateRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();


  const [selectedLocation, setSelectedLocation] = useState(null);

  // const handleLocationSelect = (address) => {
  //   setSelectedLocation(address);
  // };

  useEffect(() => {

    console.log("RECEIVED LOCATION: ", selectedLocation);

  }, [selectedLocation]);

  //Favorites
  useEffect(() => {
    const load = async () => {
      if (!username) return;
      const favs = await fetchFavorites(username);
      setFavorites(favs);
    };

    load();
  }, [username]);

  useEffect(() => {
    fetchUpcomingEvents().then(res => {
      if (res.success) {
        setUpcomingEvents(res.events);
      }
    });
  }, []);

  const handleInterestToggle = async (eventId) => {
    const res = await toggleEventInterest(eventId);
    if (res.success) {
      setUpcomingEvents(prev => prev.map(ev =>
        ev.id === eventId ? { ...ev, user_interested: res.interested, interested_count: res.interested_count } : ev
      ));
    }
  };

  useEffect(() => {
    const loadRecommendations = async () => {
      if (location.state?.restaurants) {
        console.log("Received recommended rest data:", location.state.restaurants);
        setRecommendedRestaurants(location.state.restaurants);
      } else {
        const recommendations = await fetchRecommendations();
        console.log("Received recommendations:", recommendations);
        setRecommendedRestaurants(recommendations);
      }

      if (location.state?.categories) {
        console.log("Received recommended categories data:", location.state.categories);
        setCategories(location.state.categories);
      }
    };

    loadRecommendations();
  }, [location]);

  // Geolocation — runs once, feeds Distance + Weather
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        console.log("📍 User location:", pos.coords.latitude, pos.coords.longitude);
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => console.warn("Location denied:", err)
    );
  }, []);

  // Distance-Based — waits for coords
  useEffect(() => {
    if (!userCoords) return;
    const loadNearby = async () => {
      try {
        const res = await fetch(`http://localhost:8000/api/nearby/?lat=${userCoords.lat}&lng=${userCoords.lng}`);
        const data = await res.json();
        if (data.success) setNearbyRestaurants(data.restaurants);
        console.log("📍 Nearby results:", data.restaurants.map(r => `${r.name} — ${r.distance_km}km`));
      } catch (err) {
        console.error("Nearby fetch failed:", err);
      }
    };
    loadNearby();
  }, [userCoords]);

  // Underrated
  useEffect(() => {
    const loadUnderrated = async () => {
      try {
        const res = await fetch('http://localhost:8000/api/underrated/');
        const data = await res.json();
        if (data.success) setUnderratedRestaurants(data.restaurants);
      } catch (err) {
        console.error("Underrated fetch failed:", err);
      }
    };
    loadUnderrated();
  }, []);

  // Weather-Based — waits for coords
  useEffect(() => {
    if (!userCoords) return;
    const loadWeather = async () => {
      try {
        const weatherRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${userCoords.lat}&longitude=${userCoords.lng}&current_weather=true`
        );
        const weatherData = await weatherRes.json();
        const code = weatherData.current_weather?.weathercode;

        let category = 'comfort food';
        let label = '☁️ Comfort Food';
        if (code === 0 || code === 1) { category = 'outdoor seating'; label = '☀️ Great Weather'; }
        else if (code >= 61 && code <= 67) { category = 'soup'; label = '🌧️ Rainy Day'; }
        else if (code >= 71 && code <= 77) { category = 'hotpot'; label = '❄️ Cold Day'; }
        else if (code >= 95) { category = 'comfort food'; label = '⛈️ Storm Day'; }

        setWeatherLabel(label);
        console.log(`🌤️ Weather code: ${code} → label: ${label}, category: ${category}`);


        const res = await fetch(`http://localhost:8000/api/weather-based/?category=${encodeURIComponent(category)}`);
        const data = await res.json();
        if (data.success) setWeatherRestaurants(data.restaurants);
        console.log(`🍽️ Weather picks (${label}):`, data.restaurants.map(r => r.name));
      } catch (err) {
        console.error("Weather fetch failed:", err);
      }
    };
    loadWeather();
  }, [userCoords]);

  // Personalized Nearby 
  useEffect(() => {
    if (!userCoords || !username) return;
    const loadPersonalizedNearby = async () => {
      try {
        const res = await fetch(
          `http://localhost:8000/api/personalized-nearby/?lat=${userCoords.lat}&lng=${userCoords.lng}`,
          { credentials: 'include' }
        );
        if (res.status === 401) return; // not logged in means silent skip
        const data = await res.json();
        if (data.success) {
          console.log(`Get personalzed nearby from this user`, data.restaurants);
          setPersonalizedNearbyRestaurants(data.restaurants);
          setIsPersonalized(data.personalized);
        }
      } catch (err) {
        console.error('Personalized nearby fetch failed:', err);
      }
    };
    loadPersonalizedNearby();
  }, [userCoords, username]);


  useEffect(() => {
    function handleClickOutside(event) {
      if (stateRef.current && !stateRef.current.contains(event.target)) {
        setShowStateDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [stateRef]);

  const nextSlide = () => {
    setCurrentSlide((prev) =>
      prev + 3 >= recommendedRestaurants.length ? 0 : prev + 3
    );
  };

  const prevSlide = () => {
    setCurrentSlide((prev) =>
      prev - 3 < 0 ? Math.max(0, recommendedRestaurants.length - 3) : prev - 3
    );
  };


  const handleRestaurantClick = (restaurant) => {
    navigate(`/restaurant/${restaurant.business_id}?name=${encodeURIComponent(restaurant.name)}&address=${encodeURIComponent(restaurant.address)}`);
  };


  const handleSearch = async (term) => {
    try {
      const response = await fetchRestaurants(term, false);
      return response;
    } catch (err) {
      console.error("Search error:", err);
      throw err;
    }
  };

  const [currentSearch, setCurrentSearch] = useState({
    term: '',
    location: ''
  });

  const handleSearchValuesChange = ({ searchTerm, locationSearch }) => {
    setCurrentSearch({
      term: searchTerm,
      location: locationSearch
    });
  };

  const handleSearchButtonClick = () => {
    if (currentSearch.term) {
      navigate(`/search?q=${encodeURIComponent(currentSearch.term)}${currentSearch.location ? `&state=${currentSearch.location}` : ''}`);
    }
  };


  const tempRestaurants = [
    {

      name: "Noodle Shop",
      cuisine: "Japanese",
      rating: "4",
      image: "/unsplash pics/restru 1.png",
      id: 1,
    },
    {
      name: "Mr.Gimbaap",
      cuisine: "Japanese",
      rating: "4",
      image: "/unsplash pics/restru 2.png",
      id: 2,
    },
    {
      name: "House 5",
      cuisine: "Italian",
      rating: "4.3",
      image: "/unsplash pics/restru 3.png",
      id: 3,
    },
    {
      name: "Ban Batika",
      cuisine: "Nepalese",
      rating: "4.3",
      image: "/unsplash pics/restru 4.png",
      id: 4,
    },
  ];

  const recentActivities = [
    {
      id: 1,
      user: {
        name: "Beans Life",
        avatar: "/unsplash pics/bot 1.jpg",
        rating: "4.5",
      },
      image: "/unsplash pics/reviews 1.png",
      caption:
        "The Night She Left - Lord Huron. Take Me Back To The Night We Met.",
    },
    {
      id: 2,
      user: {
        name: "Big Mac",
        avatar: "/unsplash pics/bot 2.jpg",
        rating: "4.5",
      },
      image: "/unsplash pics/reviews 2.png",
      caption: "I Had All Of You, Then Most Of You, Some And Now None Of You.",
    },
    {
      id: 3,
      user: {
        name: "MadMunch",
        avatar: "/unsplash pics/bot 3.jpg",
        rating: "4.5",
      },
      image: "/unsplash pics/reviews 3.png",
      caption:
        "A Good Place To Vibe In With Friends And Good Food Is A Plus Point.",
    },
    {
      id: 4,
      user: {
        name: "Binu",
        avatar: "/unsplash pics/bot 4.jfif",
        rating: "4.5",
      },
      image: "/unsplash pics/reviews 4.png",
      caption:
        "A Good Place To Vibe In With Friends And Good Food Is A Plus Point.",
    },
    {
      id: 5,
      user: {
        name: "Cafeophilia",
        avatar: "/unsplash pics/bot 1.jpg",
        rating: "4.5",
      },
      image: "/unsplash pics/reviews 5.png",
      caption:
        "A Good Place To Vibe In With Friends And Good Food Is A Plus Point.",
    },
    {
      id: 6,
      user: {
        name: "4 Corners",
        avatar: "/unsplash pics/bot 2.jpg",
        rating: "4.5",
      },
      image: "/unsplash pics/reviews 6.png",
      caption:
        "A Good Place To Vibe In With Friends And Good Food Is A Plus Point.",
    },
  ];

  const renderSection = (title, restaurants, slide, setSlide) => {
    if (restaurants.length === 0) return null;
    return (
      <div className="bg-[#EBE8E1] pt-10 pb-4">
        <div className="max-w-7xl mx-auto px-4">
          <h2 className="text-xl font-semibold mb-6 bg-yellow-500 text-white inline-block px-6 py-2 rounded-full">
            {title}
          </h2>
          <div className="relative mb-10">
            {restaurants.length > 3 && (
              <div className="flex justify-between absolute w-full top-1/2 transform -translate-y-1/2 z-10">
                <button
                  onClick={() => setSlide(s => s - 3 < 0 ? Math.max(0, restaurants.length - 3) : s - 3)}
                  className="bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  onClick={() => setSlide(s => s + 3 >= restaurants.length ? 0 : s + 3)}
                  className="bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70"
                >
                  <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {restaurants.slice(slide, slide + 3).map((r, i) => (
                <RestaurantCard
                  key={r.business_id}
                  restaurant={r}
                  index={i}
                  isFavorite={!!favorites[r.business_id]}
                  onFavoriteToggle={(id, added) => {
                    setFavorites(prev => ({ ...prev, [id]: added }));
                  }}
                />
              ))}
            </div>
            {restaurants.length > 3 && (
              <div className="flex justify-center mt-4">
                {Array.from({ length: Math.ceil(restaurants.length / 3) }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setSlide(i * 3)}
                    className={`h-2 w-2 mx-1 rounded-full ${Math.floor(slide / 3) === i ? 'bg-yellow-500' : 'bg-gray-300'}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className="min-h-screen bg-[#EBE8E1]">
        {/* Header */}

        <NavBar />
        {/* Hero Section with Search */}
        <div className="relative h-[29rem] bg-gray-900">
          <div className="absolute inset-0">
            <img
              src="/unsplash pics/hero image.png"
              alt="Restaurant background"
              className="w-full h-full object-cover"
            />
          </div>


          <div className="relative max-w-3xl mx-auto pt-10 pb-24 px-4">
            <div className="flex items-start px-4">
              <div className="flex-1">
                <SearchComponent
                  onSearch={handleSearch}
                  onSearchValuesChange={handleSearchValuesChange}
                />
              </div>
              <button
                onClick={handleSearchButtonClick}
                className="bg-yellow-500 p-3 rounded-md scroll-smooth -ml-3 mt-[208px]">
                <svg
                  className="h-6 w-6 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </button>
            </div>






            {/* Recommended Section */}
            <div className="max-w-7xl px-4 relative top-28">
              <h2 className="text-xl font-semibold mb-6 -mt-10 bg-yellow-500 text-white inline-block px-6 py-2 rounded-full -ml-48">
                {categories.length > 0 ? `Recommended ${categories.join(', ')} Restaurants` : 'Take a look at our recommendations!'}
              </h2>

              <div className="relative w-[580px] md:w-[1150px] -ml-52 mb-20">
                {/* Slider controls */}
                {recommendedRestaurants.length > 3 && (
                  <div className="flex justify-between absolute w-full top-1/2 transform -translate-y-1/2 z-10">
                    <button onClick={prevSlide} className="bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                    </button>
                    <button onClick={nextSlide} className="bg-black bg-opacity-50 text-white p-2 rounded-full hover:bg-opacity-70">
                      <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recommendedRestaurants.length > 0 ? (
                    recommendedRestaurants
                      .slice(currentSlide, currentSlide + 3)
                      .map((restaurant, index) => (
                        <RestaurantCard
                          key={restaurant.business_id}
                          restaurant={restaurant}
                          index={index}
                          isFavorite={!!favorites[restaurant.business_id]}
                          onFavoriteToggle={(id, added) => {
                            setFavorites(prev => ({ ...prev, [id]: added }));
                          }}
                        />
                      ))
                  ) : (
                    tempRestaurants.map((restaurant, index) => (
                      <div
                        key={index}
                        onClick={() => navigate(`/restaurant/${restaurant.id}`)}
                        className="text-black relative rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow cursor-pointer"
                      >
                        <img
                          src={restaurant.image}
                          alt={restaurant.name}
                          className="w-full h-60 object-cover"
                        />
                        <div className="p-4 absolute top-[160px] left-0 bg-black bg-opacity-50 text-white w-full">
                          <div className="flex justify-between items-center">
                            <div>
                              <h3 className="text-lg font-semibold text-white text-nowrap">
                                {restaurant.name}
                              </h3>
                              <p className="text-white">{restaurant.cuisine}</p>
                            </div>
                            <span className="text-sm text-white">
                              <span className="text-yellow-500 mr-1 text-lg">★</span>
                              {restaurant.rating}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Pagination indicator */}
                {recommendedRestaurants.length > 3 && (
                  <div className="flex justify-center mt-4">
                    {Array.from({ length: Math.ceil(recommendedRestaurants.length / 3) }).map((_, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentSlide(index * 3)}
                        className={`h-2 w-2 mx-1 rounded-full ${Math.floor(currentSlide / 3) === index ? 'bg-yellow-500' : 'bg-gray-300'
                          }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          {renderSection('Nearest To You', nearbyRestaurants, nearbySlide, setNearbySlide)}
          {personalizedNearbyRestaurants.length > 0 && renderSection(
            isPersonalized ? '✨ Picked For You' : '📍 Near You',
            personalizedNearbyRestaurants,
            personalizedNearbySlide,
            setPersonalizedNearbySlide
          )}
          {renderSection('Underrated in This Area', underratedRestaurants, underratedSlide, setUnderratedSlide)}
          {weatherRestaurants.length > 0 && renderSection(`${weatherLabel} Picks`, weatherRestaurants, weatherSlide, setWeatherSlide)}

          <div className="bg-[#252F38]">
            <div className="max-w-7xl mx-auto px-4 py-12 ">
              <div className="flex justify-center mb-8 ">
                <h2 className="text-xl font-semibold bg-yellow-500 text-white px-8 py-2 rounded-full">
                  Recent Activity
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {recentActivities.map((activity) => (
                  <div
                    key={activity.id}
                    className="bg-white rounded-lg overflow-hidden shadow-lg hover:shadow-xl transition-shadow"
                  >
                    <div className="relative h-48">
                      <img
                        src={activity.image}
                        alt={activity.caption}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black bg-opacity-40 "></div>
                    </div>
                    <div className="p-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden">
                          <img
                            src={activity.user.avatar}
                            alt={activity.user.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <h3 className="font-semibold text-gray-800">
                              {activity.user.name}
                            </h3>
                            <div className="flex items-center">
                              <span className="text-yellow-500 mr-1">★</span>
                              <span className="text-sm text-gray-600">
                                {activity.user.rating}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <p className="text-gray-600 text-sm">
                        {activity.caption}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[#EBE8E1]">
            {/* Offers & Events Section */}
            <div className="text-center py-12">
              <h2 className="bg-yellow-500 text-white inline-block px-6 py-2 rounded-full text-lg font-bold">
                Offers & Events
              </h2>
              <div className="flex justify-center flex-wrap gap-10 mt-6 px-6">
                {upcomingEvents.length === 0 ? (
                  <p className="text-gray-500 text-sm">No upcoming events right now.</p>
                ) : upcomingEvents.map((event, index) => (
                  <div
                    key={index}
                    className="bg-white shadow-lg rounded-xl overflow-hidden w-80 flex flex-col cursor-pointer transition-transform hover:-translate-y-1"
                    onClick={() => navigate(`/restaurant/${event.business_id}?name=${encodeURIComponent(event.restaurant_name)}&address=${encodeURIComponent(event.restaurant_address)}`)}
                  >
                    <img
                      src={event.picture ? `http://localhost:8000${event.picture}` : "/unsplash pics/bottom3.png"}
                      alt={event.title}
                      className="w-full h-[12rem] object-cover"
                    />
                    <div className="p-4 flex flex-col flex-1 justify-between">
                      <div>
                        <h3 className="text-lg text-left font-semibold text-gray-800 line-clamp-1">
                          {event.title}
                        </h3>
                        <p className="text-xs text-yellow-600 text-left font-bold mb-1">
                          {event.restaurant_name}
                        </p>
                        <p className="text-xs text-gray-400 text-left mb-2">
                          {new Date(event.date).toLocaleDateString()} at {event.time}
                        </p>
                        <p className="text-gray-600 text-left text-sm mt-1 line-clamp-2">
                          {event.description}
                        </p>
                      </div>

                      <div className="mt-4 pt-4 border-t border-gray-100">
                        <button
                          className={`w-full py-2 rounded font-bold text-sm transition-colors ${event.user_interested ? 'bg-yellow-500 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!username) {
                              alert("Please log in to express interest in events.");
                              return;
                            }
                            handleInterestToggle(event.id);
                          }}
                        >
                          {event.user_interested ? '⭐ Interested' : '☆ Mark Interested'}
                          ({event.interested_count})
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Footer Section */}
            <div className="bg-[#CAB07D] text-white py-10 px-6 text-center">
              <div className="flex flex-row justify-evenly items-center ">
                <h2 className="text-8xl text-bold font-bold">MunchMap</h2>
                <div className="flex justify-center gap-10 mt-6 text-sm">
                  <div className="space-y-6">
                    <a href="#" className="block hover:underline">
                      About
                    </a>
                    <a href="#" className="block hover:underline">
                      Recent Activity
                    </a>
                    <a href="#" className="block hover:underline">
                      Offers & Events
                    </a>
                    <a href="#" className="block hover:underline">
                      Top Reviewers
                    </a>
                  </div>
                </div>
                <div className="space-y-6 mt-5">
                  <p>Location ,2248</p>
                  <p>+22467723 464546</p>
                  <p>Mail@Gmail.com</p>
                  <div className="flex justify-center gap-3 mt-2">
                    <a href="#" className="text-xl">
                      🌐
                    </a>
                    <a href="#" className="text-xl">
                      📷
                    </a>
                  </div>
                </div>
              </div>
              <p className="text-sm mt-10">2025, MunchMap</p>
            </div>
          </div>
        </div >
      </div >
    </>
  );
}

export default HomePage;
