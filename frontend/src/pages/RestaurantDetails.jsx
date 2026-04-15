import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { fetchRestaurantByNameAndAddress, fetchRestaurantPhotos, fetchRestaurantEvents } from "../components/temp_api";
import { fetchFavorites } from "../components/api";
import { ArrowLeft, ArrowDown, Star, Section } from "lucide-react";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";

import "swiper/css/navigation";
import "swiper/css/autoplay";
import { Navigation, Autoplay } from "swiper/modules";
import EventsSection from "./EventsSection";
import Footer from "./Footer";
import NavBar from "../components/NavBar";
import RestaurantStatus from "../components/RestaurantStatus";
import RestaurantCard from "../components/RestaurantCard";
import LocationMap from "../components/map";
import { useAuth } from '../context/AuthContext.jsx'
import FavoriteButton from '../customFunctions/FavoriteButton';
import { toggleEventInterest } from "../components/temp_api";


const defaultImages = [
  "/unsplash pics/house 1.jpg",
  "/unsplash pics/house 2.jpg",
  "/unsplash pics/house 3.jpg",
  "/unsplash pics/house 4.jpg",
  "/unsplash pics/house 5.jpg",
];

const menuItems = [
  {
    name: "Monseuer Salad",
    price: "$15",
    image: "/unsplash pics/food1.jpg",
    description: "Fresh, Vibrant, Wholesome Mix.",
  },
  {
    name: "Monseuer Salad",
    price: "$15",
    image: "/unsplash pics/food2.jpg",
    description: "Fresh, Vibrant, Wholesome Mix.",
  },
  {
    name: "Monseuer Salad",
    price: "$15",
    image: "/unsplash pics/food3.jpg",
    description: "Fresh, Vibrant, Wholesome Mix.",
  },
  {
    name: "Monseuer Salad",
    price: "$15",
    image: "/unsplash pics/food4.jpg",
    description: "Fresh, Vibrant, Wholesome Mix.",
  },
  {
    name: "Monseuer Salad",
    price: "$15",
    image: "/unsplash pics/food5.jpg",
    description: "Fresh, Vibrant, Wholesome Mix.",
  },
  {
    name: "Monseuer Salad",
    price: "$15",
    image: "/unsplash pics/food6.jpg",
    description: "Fresh, Vibrant, Wholesome Mix.",
  },
];

const reviews = [
  {
    name: "Renish Khannal",
    avatar: "/unsplash pics/bot 1.jpg",
    text: "The ambience here is very aesthetic and I love the food here too. It's my third time eating here.",
    images: [
      "/unsplash pics/restro review 1.jpg",
      "/unsplash pics/restro review 2.jpg",
    ],
  },
  {
    name: "Bashil Shrestha",
    avatar: "/unsplash pics/bot 3.jpg",
    text: "The ambience here is very aesthetic and I love the food here too. It's my third time eating here.",
    images: [
      "/unsplash pics/restro review 3.jpg",
      "/unsplash pics/restro review 4.jpg",
      "/unsplash pics/restro review 6.jpg",
    ],
  },
  {
    name: "Prabhab Basnet",
    avatar: "/unsplash pics/bot 2.jpg",
    text: "The ambience here is very aesthetic and I love the food here too. It's my third time eating here.",
    images: [
      "/unsplash pics/restro review 5.jpg",
      "/unsplash pics/restro review 6.jpg",
    ],
  },
  {
    name: "Samridhi Rai",
    avatar: "/unsplash pics/bot 1.jpg",
    text: "The ambience here is very aesthetic and I love the food here too. It's my third time eating here.",
    images: [
      "/unsplash pics/restro review 7.jpg",
      "/unsplash pics/restro review 8.jpg",
    ],
  },
];

const defaultEvents = [
  {
    title: "Jazz Music Concert",
    date: "24th December, 2024",
    image: "/unsplash pics/event1.jpg",
  },
  {
    title: "Indie Eve",
    date: "27th December, 2024",
    image: "/unsplash pics/event2.jpg",
  },
  {
    title: "Disco Night",
    date: "29th December, 2024",
    image: "/unsplash pics/event3.jpg",
  },
];

function RestaurantDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchParams] = useSearchParams();
  const name = location.state?.name || searchParams.get('name');
  const address = location.state?.address || searchParams.get('address');

  const [restaurant, setRestaurant] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [showScrollButton, setShowScrollButton] = useState(true);
  const [showFullscreenMap, setShowFullscreenMap] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [displayCount, setDisplayCount] = useState(6);
  const [sortBy, setSortBy] = useState('date');
  const { isLoggedIn, user_id: currentUser, username: currentUsername } = useAuth();
  const [isLoadingReviews, setIsLoadingReviews] = useState(false);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [userReview, setUserReview] = useState(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isCheckingFavorite, setIsCheckingFavorite] = useState(true);
  const [favorites, setFavorites] = useState({});
  //const userReview = reviews.find(review => review.user_id === currentUser?.id);

  const [similarRestaurants, setSimilarRestaurants] = useState([]);
  const [isLoadingSimilar, setIsLoadingSimilar] = useState(false);
  const [errorSimilar, setErrorSimilar] = useState(null);

  const [reviewForm, setReviewForm] = useState({
    show: false,
    mode: 'add',
    reviewId: null,
    text: '',
    stars: 0
  });


  useEffect(() => {
    const loadFavorites = async () => {
      if (!currentUsername) return;
      const favs = await fetchFavorites(currentUsername);
      setFavorites(favs);
    };

    loadFavorites();
  }, [currentUsername]);

  useEffect(() => { //for reviews
    const fetchReviews = async () => {
      if (!restaurant?.business_id) return;

      setIsLoadingReviews(true);
      try {
        const response = await fetch(`http://localhost:8000/api/reviews/?business_id=${restaurant.business_id}&sort=${sortBy}`);
        const data = await response.json();
        if (response.ok) {
          const reviewsData = data.reviews;
          console.log("REVIEWS DATA: ", reviewsData)
          setReviews(reviewsData);

          // Find the current user's review if logged in
          if (currentUser) {
            console.log("currentUser value here: ", currentUser)
            const userRev = reviewsData.find(
              r => r.user_id === currentUser?.toString()
            );
            console.log("USER REV VALUE: ", userRev)
            setUserReview(userRev || null);
          }
        } else {
          throw new Error(data.error || 'Failed to fetch reviews');
        }
      } catch (err) {
        console.error("Error fetching reviews:", err);
        setError(err.message);
      } finally {
        setIsLoadingReviews(false);
      }
    };

    fetchReviews();
  }, [restaurant?.business_id, sortBy]);

  useEffect(() => {
    const checkFavoriteStatus = async () => {
      console.log("checkFavoriteStatus fired", { isLoggedIn, currentUser, business_id: restaurant?.business_id });


      if (!isLoggedIn || !currentUser || !restaurant?.business_id) {
        setIsCheckingFavorite(false);
        return;
      }

      try {
        const response = await fetch('http://localhost:8000/api/check_favorite/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            business_id: restaurant.business_id
          }),
          credentials: 'include'
        });

        if (response.ok) {
          const data = await response.json();
          console.log("check_favorite response:", data);


          setIsFavorite(data.is_favorite);
        }
      } catch (err) {
        console.error("Error checking favorite status:", err);
      } finally {
        setIsCheckingFavorite(false);
      }
    };

    checkFavoriteStatus();
  }, [isLoggedIn, currentUser, restaurant?.business_id]);


  const handleAddReviewClick = () => {
    setReviewForm({
      show: true,
      mode: 'add',
      reviewId: null,
      text: '',
      stars: 0
    });
  };

  const handleEditReviewClick = (review) => {
    setReviewForm({
      show: true,
      mode: 'edit',
      reviewId: review.review_id,
      text: review.text,
      stars: review.stars
    });
  };


  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm("Are you sure you want to delete this review?")) return;

    try {
      const response = await fetch(`http://localhost:8000/api/deletereviews/${reviewId}/`, {
        method: 'DELETE',
        credentials: 'include'
      });

      if (response.ok) {
        setReviews(prev => prev.filter(r => r.review_id !== reviewId));
        setUserReview(null);
      } else {
        throw new Error('Failed to delete review');
      }
    } catch (err) {
      console.error("Error deleting review:", err);
      setError(err.message);
    }
  };

  const handleSubmitReview = async () => {
    if (!currentUser || reviewForm.stars === 0 || !reviewForm.text.trim()) return;

    setIsSubmittingReview(true);

    try {
      const response = await fetch('http://localhost:8000/api/createreview', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          business_id: restaurant.business_id,
          stars: reviewForm.stars,
          text: reviewForm.text.trim(),
        }),
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        const { review, restaurant: updatedRestaurant } = data;

        // Update reviews list
        setReviews(prev => [review, ...prev]);

        // Update restaurant stats
        setRestaurant(prev => ({
          ...prev,
          review_count: updatedRestaurant.review_count,
          stars: updatedRestaurant.stars
        }));

        // Update user review reference
        setUserReview(review);

        // Close form
        setReviewForm(prev => ({ ...prev, show: false }));
      } else {
        throw new Error('Failed to submit review');
      }
    } catch (err) {
      console.error("Error submitting review:", err);
      setError(err.message);
    } finally {
      setIsSubmittingReview(false);
    }
  };



  const handleUpdateReview = async () => {
    if (!currentUser || !reviewForm.reviewId || reviewForm.stars === 0 || !reviewForm.text.trim()) return;

    setIsSubmittingReview(true);

    try {
      const response = await fetch(`http://localhost:8000/api/editreview/${reviewForm.reviewId}/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stars: reviewForm.stars,
          text: reviewForm.text.trim(),
        }),
        credentials: 'include'
      });

      if (response.ok) {
        const updatedReview = await response.json();
        setReviews(prev => prev.map(review =>
          review.review_id === reviewForm.reviewId ? updatedReview : review
        ));
        setReviewForm(prev => ({ ...prev, show: false }));
      } else {
        throw new Error('Failed to update review');
      }
    } catch (err) {
      console.error("Error updating review:", err);
      setError(err.message);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleReaction = async (reviewId, reactionType) => {
    if (!currentUser) {
      alert("Please login to react to reviews");
      return;
    }

    try {
      const response = await fetch(`http://localhost:8000/api/reviews/${reviewId}/react/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          reaction_type: reactionType,
          action: 'toggle'  // Tell backend we want to toggle
        }),
        credentials: 'include'
      });

      if (response.ok) {
        const data = await response.json();
        // Update local state with the new counts and user's reaction status
        setReviews(prev => prev.map(review => {
          if (review.review_id === reviewId) {
            return {
              ...review,
              [reactionType]: data.new_count,
              user_has_reacted: {
                ...review.user_has_reacted,
                [reactionType]: data.has_reacted
              }
            };
          }
          return review;
        }));
      } else {
        throw new Error('Failed to update reaction');
      }
    } catch (err) {
      console.error("Error updating reaction:", err);
    }
  };



  useEffect(() => {
    console.log("CURRENT USER: ", currentUser)
    console.log("User review: ", userReview)
  }, [currentUser, userReview]);


  useEffect(() => {

    console.log("DETAILS RECEIVED: ", id, name, address)

    const loadRestaurant = async () => {
      if (!name || !address) return;

      setIsLoading(true);
      setError(null);

      try {
        // Fetch restaurant details
        const response = await fetchRestaurantByNameAndAddress(name, address, id);

        if (response.success) {
          const restaurantData = response.restaurants[0];
          console.log("DEBUG - Restaurant Hours Data:", restaurantData.hours);
          setRestaurant(restaurantData);

          // Use injected photos if available
          if (restaurantData.photos && restaurantData.photos.length > 0) {
            const mappedPhotos = restaurantData.photos.map(p => 
              p.url.startsWith('/') ? `http://localhost:8000${p.url}` : p.url
            );
            setPhotos(mappedPhotos);
          } else {
            setPhotos(defaultImages);
          }

          // Fetch events if business_id is available
          if (restaurantData.business_id) {
            try {
              const eventsResponse = await fetchRestaurantEvents(restaurantData.business_id);
              if (eventsResponse.success && eventsResponse.events.length > 0) {
                setEvents(eventsResponse.events);
              } else {
                setEvents(defaultEvents);
              }
            } catch (eventsError) {
              console.error("Error fetching events:", eventsError);
              setEvents(defaultEvents);
            }
          } else {
            setEvents(defaultEvents);
          }
        } else {
          setError(response.error || 'Failed to load restaurant');
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setIsLoading(false);
      }
    };

    loadRestaurant();
  }, [id, name, address]);

  useEffect(() => {
    if (!restaurant?.business_id) return;

    const fetchSimilar = async () => {
      setIsLoadingSimilar(true);
      setErrorSimilar(null);
      try {
        const response = await fetch(`http://localhost:8000/api/similarrestaurants/${restaurant.business_id}/`);


        if (!response.ok) {
          throw new Error('Could not fetch similar restaurants.');
        }
        const data = await response.json();
        console.log("RESTAURANTS SIMILAR TO THISssss: ", data.similar_restaurants)
        setSimilarRestaurants(data.similar_restaurants || []);
      } catch (err) {
        console.error("Error fetching similar restaurants:", err);
        setErrorSimilar(err.message);
      } finally {
        setIsLoadingSimilar(false);
      }
    };

    fetchSimilar();
  }, [restaurant?.business_id]);



  useEffect(() => {
    const handleScroll = () => {
      setShowScrollButton(
        window.innerHeight + window.scrollY < document.body.offsetHeight - 100
      );
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSimilarClick = (similarRest) => {

    /*navigate(`/restaurant/${similarRest.business_id}`, {
      state: { name: similarRest.name, address: similarRest.full_address }
    });*/
    console.log("DETAILS TO SEND: ", similarRest.name)
    navigate(`/restaurant/${similarRest.business_id}`, {
      state: {
        name: similarRest.name,
        address: similarRest.address,
      }
    });
  };

  if (isLoading) {
    return <div className="p-4 text-white">Loading...</div>;
  }

  if (error) {
    return <div className="p-4 text-red-500">{error}</div>;
  }

  if (!restaurant) {
    return <div className="p-4 text-white">Restaurant not found</div>;
  }

  const formatHours = (hoursString) => {
    // Check for null, undefined, "nan", or the "0:0-0:0" placeholder
    if (!hoursString ||
      hoursString.toLowerCase() === "nan" ||
      hoursString === "0:0-0:0") {
      return "Closed";
    }

    // Split into open and close parts
    const parts = hoursString.split('-');
    if (parts.length !== 2) return "Closed"; // Safety check for malformed strings

    const [openTime, closeTime] = parts;

    const formatTime = (time) => {
      const timeParts = time.split(':');
      const hours = Number(timeParts[0]);
      // Use 0 if the minutes part is missing
      const minutes = Number(timeParts[1] || 0);

      const period = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;

      // Ensure minutes is a number before calling toString()
      return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`;
    };

    return `${formatTime(openTime)} - ${formatTime(closeTime)}`;
  };

  const handleInterestToggle = async (eventId) => {
    const res = await toggleEventInterest(eventId);
    if (res.success) {
      setEvents(prev => prev.map(ev =>
        ev.id === eventId ? { ...ev, user_interested: res.interested, interested_count: res.interested_count } : ev
      ));
    }
  };


  return (
    <>
      <div className="min-h-screen bg-gray-900 text-white  py-6 flex flex-col">
        {/* Yo ho Heder section*/}
        <NavBar />
        {/* Yo Ho Content Section */}
        <div className="flex flex-col lg:flex-row justify-content:space justify-around items-center mt-20">
          {/* Yo Ho Text Content */}
          <div className="text-left max-w-lg">
            <h1 className="text-yellow-400 text-9xl font-bold -ml-1">
              {restaurant.name}
            </h1>
            {restaurant.categories && (
              <div className="mt-5">
                <div className="flex flex-wrap gap-3 mb-2">
                  {restaurant.categories
                    .split(',')
                    .map(c => c.trim())
                    .slice(0, showAllCategories ? undefined : 3)
                    .map((category, index) => (
                      <span
                        key={index}
                        className="px-4 py-2 bg-white bg-opacity-20 text-white rounded-full text-lg backdrop-blur-sm transition-all hover:bg-opacity-30"
                      >
                        {category}
                      </span>
                    ))
                  }
                </div>

                {restaurant.categories.split(',').length > 3 && (
                  <button
                    onClick={() => setShowAllCategories(!showAllCategories)}
                    className="flex items-center gap-1 mt-2 text-white text-lg font-medium hover:text-opacity-80 transition-all"
                  >
                    {showAllCategories ? (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
                        </svg>
                        Show Less
                      </>
                    ) : (
                      <>
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                        </svg>
                        Show More
                      </>
                    )}
                  </button>
                )}
              </div>
            )}


            {/* Yo Ho Rating */}
            <div className="flex items-center gap-4 mt-4">
              <div className="flex items-center bg-yellow-500 text-white px-4 py-1 rounded-full w-fit">
                <span className="text-2xl font-semibold">
                  {restaurant.stars}
                </span>
                <Star className="ml-1 fill-current" size={20} />
              </div>
              {isCheckingFavorite ? (
                <div className="ml-4 p-2 text-gray-400">
                  <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                </div>
              ) : (
                <FavoriteButton
                  businessId={restaurant.business_id}
                  isFavorite={isFavorite}
                  onFavoriteToggle={(id, added) => setIsFavorite(added)}
                  className="ml-4"
                />
              )}

            </div>
            <div className="mt-1">
              <RestaurantStatus hours={restaurant.hours} />
            </div>
            {restaurant.attributes && (
              <div className="mt-4 flex flex-wrap gap-2">
                {Object.entries(restaurant.attributes)
                  .flatMap(([key, value]) => {
                    // Handle nested objects (ambience, best_nights, good_for_meal, etc.)
                    if (value && typeof value === 'object' && !Array.isArray(value)) {
                      return Object.entries(value)
                        .filter(([, v]) => v === true)
                        .map(([subKey]) => ({
                          label: subKey.replace(/_/g, ' ')
                            .split(' ')
                            .map(w => w.charAt(0).toUpperCase() + w.slice(1))
                            .join(' ')
                        }));
                    }
                    // Handle boolean true
                    if (value === true) {
                      return [{ label: key.replace(/restaurants_|business_/gi, '').replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') }];
                    }
                    // Handle meaningful strings (not empty)
                    if (typeof value === 'string' && value.trim() !== '') {
                      const cleanKey = key.replace(/restaurants_|business_/gi, '').replace(/_/g, ' ').split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
                      return [{ label: `${cleanKey}: ${value.replace(/_/g, ' ')}` }];
                    }
                    // Handle price range number
                    if (key === 'restaurants_price_range_2' && typeof value === 'number') {
                      return [{ label: '$'.repeat(value) }];
                    }
                    return [];
                  })
                  .map(({ label }, index) => (
                    <span key={index} className="px-3 py-1 bg-white bg-opacity-10 text-white text-sm rounded-full border border-white border-opacity-20 backdrop-blur-sm">
                      {label}
                    </span>
                  ))
                }
              </div>
            )}
          </div>


          <div className="mt-20 lg:mt-0 border-4 border-yellow-500 p-2 rounded-lg">
            <Swiper
              navigation={true}
              modules={[Navigation, Autoplay]}
              autoplay={{ delay: 3000, disableOnInteraction: false }}
              className="w-full max-w-md lg:max-w-lg xl:max-w-xl rounded-lg"
            >
              {photos.map((image, index) => (
                <SwiperSlide key={index} className="flex justify-center">
                  <img
                    src={image}
                    alt={restaurant.name}
                    className="w-full h-80 object-cover rounded-md shadow-md"
                  />
                </SwiperSlide>
              ))}
            </Swiper>
          </div>
        </div>
        {/* Yo Ho Scroll Down Button */}
        {showScrollButton && (
          <div className="flex justify-center mt-16">
            <button
              onClick={() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })}
              className="bg-yellow-500 hover:bg-yellow-600 p-3 rounded-full cursor-pointer mb-20 transition-all"
            >
              <ArrowDown className="text-white" size={32} />
            </button>
          </div>
        )}

        {/*Food Menu Section*/}

        <div className="bg-[#EBE8E1] w-[100%] py-24  px-6 lg:px-16">
          {/* Section Heading */}
          <div className="flex justify-between items-center mb-6">
            <div className=""></div>
            <h2 className="text-3xl font-bold text-yellow-500">
              Food Menu
            </h2>
            <div className="flex-grow-0">
            </div>
          </div>

          {/* Yo Ho Food Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-10">
            {menuItems.map((item, index) => (
              <div
                key={index}
                className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow duration-300"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-full h-64 object-cover"
                />
                <div className="p-4">
                  <div className="flex justify-between items-center">
                    <p className="text-black text-sm -scroll-mt-3.5">
                      {item.description}
                    </p>
                    <h3 className="text-lg font-semibold">{item.name}</h3>
                    <span className="text-black">{item.price}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Events Section */}
        {events.length > 0 && (
          <EventsSection
            events={events}
            onToggleInterest={handleInterestToggle}
            username={currentUsername}
          />
        )}

        <section className="bg-gray-900 text-white py-16 px-4">
          <div className="max-w-6xl mx-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-3xl md:text-4xl font-bold text-yellow-400">
                Reviews
              </h2>
              <div className="flex items-center gap-4">
                {currentUser && userReview
                  ? (
                    <button
                      onClick={() => handleEditReviewClick(userReview)}
                      className="bg-yellow-500 text-black px-4 py-2 rounded font-medium hover:bg-yellow-600"
                    >
                      Edit Your Review
                    </button>
                  ) : isLoggedIn ? (
                    <button
                      onClick={handleAddReviewClick}
                      className="bg-yellow-500 text-black px-4 py-2 rounded font-medium hover:bg-yellow-600"
                    >
                      Add Review
                    </button>
                  ) : null}


                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="bg-gray-800 text-white p-2 rounded"
                >
                  <option value="-date">Newest</option>
                  <option value="-stars">Highest Rating</option>
                  <option value="stars">Lowest Rating</option>
                </select>
              </div>
            </div>

            {isLoadingReviews ? (
              <div className="text-center py-8">Loading reviews...</div>
            ) : reviews.length === 0 ? (
              <div className="text-center py-8">No reviews yet</div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {reviews.slice(0, displayCount).map((review) => (
                    <div key={review.review_id} className="bg-gray-100 text-black p-6 rounded-lg shadow-lg flex flex-col gap-4">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gray-300 flex items-center justify-center">
                            <span className="text-lg font-semibold">
                              {review.user_name.charAt(0).toUpperCase()}
                            </span>
                          </div>

                          <div>
                            <h3 className="font-bold text-lg">{review.user_name}</h3>
                            <div className="flex items-center">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  className={`h-4 w-4 ${i < Math.floor(review.stars) ? 'fill-yellow-500 text-yellow-500' : 'text-gray-400'}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-500">
                            {new Date(review.date).toLocaleDateString()}
                          </span>
                          {currentUser?.toString() === review.user_id && (
                            <button
                              onClick={() => handleDeleteReview(review.review_id)}
                              className="text-red-500 hover:text-red-700 ml-2"
                              title="Delete review"
                            >
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                              </svg>
                            </button>
                          )}
                        </div>

                      </div>

                      <p className="text-sm text-black">{review.text}</p>

                      <div className="flex gap-4 mt-auto">
                        <button
                          onClick={() => handleReaction(review.review_id, 'useful')}
                          className={`flex items-center gap-1 text-sm ${review.user_has_reacted?.useful
                            ? 'text-yellow-500'
                            : 'hover:text-yellow-500'
                            }`}
                        >
                          👍 Useful ({review.useful})
                        </button>
                        <button
                          onClick={() => handleReaction(review.review_id, 'funny')}
                          className={`flex items-center gap-1 text-sm ${review.user_has_reacted?.funny
                            ? 'text-yellow-500'
                            : 'hover:text-yellow-500'
                            }`}
                        >
                          😂 Funny ({review.funny})
                        </button>
                        <button
                          onClick={() => handleReaction(review.review_id, 'cool')}
                          className={`flex items-center gap-1 text-sm ${review.user_has_reacted?.cool
                            ? 'text-yellow-500'
                            : 'hover:text-yellow-500'
                            }`}
                        >
                          😎 Cool ({review.cool})
                        </button>
                      </div>

                    </div>

                  ))}
                </div>

                {reviews.length > displayCount && (
                  <div className="text-center mt-8">
                    <button
                      onClick={() => setDisplayCount(prev => prev + 6)}
                      className="bg-yellow-500 text-black px-6 py-2 rounded font-medium hover:bg-yellow-600 transition"
                    >
                      See More Reviews
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
      {/* --- NEW: "You Might Also Like" Section --- */}
      <section className="bg-gray-800 text-white py-16 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-yellow-400 text-center mb-10">
            You Might Also Like
          </h2>
          {isLoadingSimilar ? (
            <div className="text-center">Loading similar restaurants...</div>
          ) : errorSimilar ? (
            <div className="text-center text-red-500">{errorSimilar}</div>
          ) : similarRestaurants.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {similarRestaurants.map((simRest, index) => (
                <RestaurantCard
                  key={simRest.business_id}
                  restaurant={{
                    ...simRest,
                    address: simRest.address || simRest.full_address
                  }}
                  index={index}
                  isFavorite={!!favorites[simRest.business_id]}
                  onFavoriteToggle={(id, added) => {
                    setFavorites(prev => ({ ...prev, [id]: added }));
                  }}
                />
              ))}
            </div>
          ) : (
            <div className="text-center text-gray-400">No similar restaurants found.</div>
          )}
        </div>
      </section>

      <section className="p-8 bg-zinc-900 text-sm-gray-800"></section>
      <div className="text-black py-14 px-16"></div>


      <footer className="bg-gray-900 text-white py-12 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center">
          {/* Map Section */}
          <div className="relative w-80 h-60 rounded-lg overflow-hidden">
            <LocationMap
              lat={restaurant.latitude}
              lon={restaurant.longitude}
              businessName={restaurant.name}
            />
            <button
              onClick={() => setShowFullscreenMap(true)}
              className="absolute bottom-2 right-2 bg-black bg-opacity-70 text-white p-2 rounded-full hover:bg-opacity-100 transition-all z-10" // Added z-10 here
              aria-label="Expand map"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M3 4a1 1 0 011-1h4a1 1 0 010 2H6.414l2.293 2.293a1 1 0 01-1.414 1.414L5 6.414V8a1 1 0 01-2 0V4zm9 1a1 1 0 010-2h4a1 1 0 011 1v4a1 1 0 01-2 0V6.414l-2.293 2.293a1 1 0 11-1.414-1.414L13.586 5H12zm-9 7a1 1 0 012 0v1.586l2.293-2.293a1 1 0 111.414 1.414L6.414 15H8a1 1 0 010 2H4a1 1 0 01-1-1v-4zm13-1a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 010-2h1.586l-2.293-2.293a1 1 0 111.414-1.414L15 13.586V12a1 1 0 011-1z" clipRule="evenodd" />
              </svg>
            </button>
          </div>

          {/*for fullscreen map */}
          {showFullscreenMap && (
            <div className="fixed inset-0 z-50 bg-black bg-opacity-90 flex items-center justify-center p-4">
              <button
                onClick={() => setShowFullscreenMap(false)}
                className="absolute top-6 right-6 text-white text-4xl z-50 hover:text-yellow-500"
              >
                &times;
              </button>
              <div className="w-full h-full max-w-7xl mx-auto">
                <LocationMap
                  lat={restaurant.latitude}
                  lon={restaurant.longitude}
                  businessName={restaurant.name}
                  className="w-full h-full"
                />
              </div>
            </div>
          )}

          {/* Address */}
          <p className="text-2xl mr-10 text-white mb-10">
            📍
            {restaurant.full_address.split(',').map((line, index) => (
              <React.Fragment key={index}>
                {line.trim()}
                <br />
              </React.Fragment>
            ))}
          </p>

          {/* Opening Hours */}
          <div className="text-center md:text-left mt-7 md:mt-0">
            <h4 className="text-2xl font-semibold mb-4">Opening Hours:</h4>
            {restaurant.hours && (
              <div className="text-lg">
                {Object.entries(restaurant.hours).map(([day, hours]) => (
                  <p key={day}>
                    {day.charAt(0).toUpperCase() + day.slice(1)}: {formatHours(hours)}
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>
      <div>
        <Footer />
      </div>
      {reviewForm.show && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 p-6 rounded-lg max-w-md w-full">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-yellow-500">
                {reviewForm.mode === 'edit' ? 'Edit Your Review' : 'Write a Review'}
              </h3>
              <button
                onClick={() => setReviewForm(prev => ({ ...prev, show: false }))}
                className="text-white hover:text-yellow-500"
              >
                &times;
              </button>
            </div>

            <div className="mb-4">
              <label className="block text-white mb-2">Your Rating</label>
              <div className="flex">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setReviewForm(prev => ({ ...prev, stars: star }))}
                    className="focus:outline-none"
                  >
                    <Star
                      className={`h-8 w-8 ${star <= reviewForm.stars ? 'fill-yellow-500 text-yellow-500' : 'text-gray-400'}`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={reviewForm.text}
              onChange={(e) => setReviewForm(prev => ({ ...prev, text: e.target.value }))}
              placeholder="Share your experience..."
              className="w-full p-3 bg-gray-700 text-white rounded mb-4 h-32"
            />

            <button
              onClick={reviewForm.mode === 'edit' ? handleUpdateReview : handleSubmitReview}
              disabled={isSubmittingReview || reviewForm.stars === 0 || !reviewForm.text.trim()}
              className={`bg-yellow-500 text-black px-4 py-2 rounded font-medium w-full ${isSubmittingReview || reviewForm.stars === 0 || !reviewForm.text.trim()
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:bg-yellow-600'
                }`}
            >
              {isSubmittingReview
                ? 'Submitting...'
                : reviewForm.mode === 'edit'
                  ? 'Update Review'
                  : 'Submit Review'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default RestaurantDetails;
