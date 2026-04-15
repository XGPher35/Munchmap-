
import { useState, useEffect } from "react";
import {
  BrowserRouter as Router,
  Route,
  Routes,
  Navigate,
  useNavigate,
  useLocation,
} from "react-router-dom";
import HomePage from "./pages/Home";
import SignupPage from "./pages/Signup";
import SurveyPage from "./pages/Survey";
import LoginPage from "./pages/Login";
import PasswordReset from "./pages/PasswordReset";
import PasswordResetConfirmation from "./pages/PasswordResetConfirmation";
import RestaurantDetails from "./pages/RestaurantDetails";
import RestaurantSearch from './pages/search.jsx';
import RestaurantDashboard from './pages/BusinessDashboard.jsx';
import BusinessForm from './pages/BusinessForm.jsx';
import PaymentMethodPage from './pages/Payment.jsx'
import UserProfile from './pages/UserProfile.jsx';
import CommunityPage from './pages/CommunityPage.jsx';
import { fetchSelectedCategories } from './components/api.js';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import VerifyEmailPage from './pages/VerifyEmailPage.jsx';


import { logout, getAuthToken, removeAuthToken } from "./components/api";


const LogoutHandler = ({ onLogout }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshAuth } = useAuth();

  useEffect(() => {
    const performLogout = async () => {
      try {
        await logout();
        removeAuthToken();
        onLogout();
        await refreshAuth();

        if (location.state?.redirectTo) {
          const { redirectTo, redirectState } = location.state;

          let finalState = {};

          if (redirectState?.logoutReason === 'business_login') {
            finalState = { isBusiness: true };
          }
          else if (redirectState?.logoutReason === 'business_signup') {
            finalState = { isBusiness: true };
          }

          navigate(redirectTo, {
            state: finalState
          });
        } else {
          navigate('/login');
        }
      } catch (error) {
        console.error("Logout failed:", error);
        navigate('/login');
      }
    };

    performLogout();
  }, [onLogout, navigate, location.state]);

  return <div>Logging out...</div>;
};


function AppRoutes() {
  const { isLoggedIn, is_staff: isBusiness, user_id: currentUserId, authLoading, isNewSignup } = useAuth();

  const [isSignedUp, setIsSignedUp] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState([]);

  useEffect(() => {
    console.log("Business value changed:", isBusiness);
  }, [isBusiness]);

  // useEffect(() => {
  //   console.log("canEditPreferences:", canEditPreferences, "isLoggedIn:", isLoggedIn);
  // }, [canEditPreferences, isLoggedIn]);


  useEffect(() => {
    const fetchSelectedCategories_ = async () => {
      if (!isLoggedIn) return;

      try {
        const selCat = await fetchSelectedCategories();
        const userCategories = selCat.find(cat => cat.userId === currentUserId)?.selectedCategories || [];
        console.log("This user's categories: ", userCategories)
        setSelectedCategories(userCategories);
      } catch (error) {
        console.error("Error fetching categories:", error);
      }
    };

    fetchSelectedCategories_();
  }, [isLoggedIn, currentUserId]);

  const handleLogout = () => {
    removeAuthToken();
    setIsSignedUp(false);
  };

  return (
    <Routes>
      <Route
        path="/login"
        element={
          isLoggedIn ? (
            isBusiness ? (
              <Navigate to={`/businessprofile/${currentUserId}`} replace />
            ) : (
              <Navigate to="/" replace />
            )
          ) : (
            <LoginPage />
          )
        }
      />

      <Route
        path="/signup"
        element={
          isLoggedIn && !isNewSignup ? (
            isBusiness ? (
              <Navigate to="/businessform" />
            ) : (
              <Navigate to="/" />
            )
          ) : (
            <SignupPage />
          )
        }
      />
      <Route
        path="/businessform"
        element={
          authLoading ? (
            <div>Loading...</div>
          ) : !isLoggedIn ? (
            <Navigate to="/login" replace />
          ) : !isBusiness ? (
            <Navigate to="/" replace />
          ) : (
            <BusinessForm />
          )
        }
      />
      <Route
        path="/search"
        element={<RestaurantSearch />}
      />
      <Route
        path="/survey"
        element={(() => {
          const canEdit = sessionStorage.getItem('canEditPreferences') === 'true';
          console.log({ authLoading, isLoggedIn, isNewSignup, canEdit });

          if (authLoading) return <div>Loading...</div>;

          if (isLoggedIn && !isNewSignup && !canEdit) {
            return isBusiness
              ? <Navigate to={`/businessprofile/${currentUserId}`} replace />
              : <Navigate to="/" replace />;
          }

          return <SurveyPage />;
        })()}
      />

      <Route path="/verify-email/:uid/:token" element={<VerifyEmailPage />} />
      <Route path="/password-reset" element={<PasswordReset />} />
      <Route path="/reset-password-confirm/:uid/:token" element={<PasswordResetConfirmation />} />
      <Route path="/community" element={<CommunityPage />} />
      <Route path="/payment" element={isBusiness ? <PaymentMethodPage /> : null} />
      <Route
        path="/logout"
        element={
          <LogoutHandler
            onLogout={handleLogout}
          />
        }
      />
      <Route path="/" element={
        <HomePage />
      }
      />
      <Route
        path="/businessprofile/:user_id"
        element={
          authLoading ? (
            <div>Loading...</div>
          ) : isBusiness ? (
            <RestaurantDashboard />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />

      <Route
        path="/profile/:username"
        element={
          authLoading ? (
            <div>Loading...</div>
          ) : isLoggedIn ? (
            <UserProfile />
          ) : (
            <Navigate to="/signup" />
          )
        }
      />

      <Route
        path="/restaurant/:id"
        element={<RestaurantDetails />
        } />
    </Routes>
  );
}

function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}

export default App;