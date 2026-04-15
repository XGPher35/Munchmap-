import React, { useState } from "react";
import { loginAPI } from "../components/api";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function LoginPage() {
  const { refreshAuth } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  const navigate = useNavigate();
  const location = useLocation();

  const [isBusiness, setIsBusiness] = useState(
    location.state?.isBusiness || false
  );

  const toggleBusinessAccount = () => {
    setIsBusiness(true);
  };

  const handleLogin = async () => {
    try {
      const response = await loginAPI(username, password, isBusiness);
      console.log("Response received from login:", response);

      if (response.message && response.token) {
        localStorage.setItem("authToken", response.token);
        localStorage.setItem("isBusiness", isBusiness.toString());
        await refreshAuth();
        setMessage(response.message);
        console.log("ERROR: ", response.message)
        navigate("/home")
      } else {
        setMessage("Invalid response from server");
      }
    } catch (error) {
      console.error("Error during login:", error);
      setMessage(error.message);
    }
  };

  return (
    <div className="flex h-screen bg-slate-900">
      {/* Image Section */}
      <div className="hidden md:block md:w-1/2">
        <img
          src="/unsplash pics/loginpic.jpg"
          alt="Login Illustration"
          className="w-full h-full object-cover"
        />
      </div>
      {/* Login Form Section */}
      <div className="w-full md:w-1/2 h-screen flex items-center justify-center bg-slate-800 p-8">
        <div className="w-full max-w-sm space-y-6">
          <h2 className="text-3xl font-bold text-yellow-500 text-center">
            {isBusiness ? "Login to your Business Account" : "Log In"}
          </h2>

          {!isBusiness ? (
            <div className="mb-4 text-center">
              <button
                type="button"
                onClick={toggleBusinessAccount}
                className="text-yellow-500 hover:text-yellow-400 underline"
              >
                Business Login? Click Here
              </button>
            </div>
          ) : (
            <div className="mb-4 text-center">
              <button
                type="button"
                onClick={() => setIsBusiness(false)}
                className="text-yellow-500 hover:text-yellow-400 underline"
              >
                Are you a user? Click here to login
              </button>
            </div>
          )}

          {/* Username Input */}
          <div className="space-y-2">
            <input
              type="text"
              placeholder={isBusiness ? "Business Name" : "Username"}
              className="w-full bg-slate-700 border border-yellow-500/20 rounded-md px-4 py-3 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
              onChange={(e) => setUsername(e.target.value)}
              value={username}
            />
          </div>

          {/* Password Input */}
          <div className="space-y-2">
            <input
              type="password"
              placeholder="Password"
              className="w-full bg-slate-700 border border-yellow-500/20 rounded-md px-4 py-3 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
              onChange={(e) => setPassword(e.target.value)}
              value={password}
            />
          </div>

          {/* Forgot Password Link */}
          <div className="text-right">
            <Link
              to="/password-reset"
              className="text-sm text-yellow-500 hover:text-yellow-400"
            >
              Forgot Password?
            </Link>
          </div>

          {/* Login Button */}
          <button
            className="w-full bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors"
            onClick={handleLogin}
          >
            {isBusiness ? "Business Login" : "Log In"}
          </button>

          {/* Error Message */}
          {message && (
            <p className="text-red-500 text-sm text-center">{message}</p>
          )}

          {/* Sign Up Link */}
          <div className="text-center text-sm">
            <span className="text-gray-400">Not signed in yet? </span>
            <Link
              to="/signup"
              state={{ isBusiness: isBusiness }}
              className="text-yellow-500 hover:text-yellow-400"
            >
              {isBusiness ? "Sign up your business account" : "Sign Up Now"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
export default LoginPage;
