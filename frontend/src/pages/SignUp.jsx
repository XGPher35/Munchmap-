import React, { useState } from "react";
import { signup, setAuthToken } from "../components/api";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { signupValidation } from "../customFunctions/validation.jsx";
import { useAuth } from "../context/AuthContext.jsx";

function SignupPage() {
  const { refreshAuth, setIsNewSignup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [verificationSent, setVerificationSent] = useState(false);
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [errors, setErrors] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    general: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const toggleBusinessAccount = () => {
    setIsBusiness(true);
  };

  const [isBusiness, setIsBusiness] = useState(
    location.state?.isBusiness || false
  );

  const handleSignup = async (e) => {
    e.preventDefault();
    console.log("Form submitted!");

    const { isValid, newErrors } = signupValidation(formData);

    if (!isValid) {
      console.log("Validation Errors:", newErrors);
      setErrors(newErrors);
      return;
    }

    try {
      const response = await signup(
        formData.username,
        formData.password,
        formData.email,
        isBusiness,
      );
      console.log("Signup Response:", response);

      if (response.message) {
        setVerificationSent(true);
      } else {
        setErrors((prev) => ({
          ...prev,
          general: response.message || "Signup failed",
        }));
      }
    } catch (error) {
      console.error("Error during signup:", error);

      let errorMessage = "Error during signup"; // Default message

      if (error.response) {
        // 500 for already exisiting user
        console.log("Error status: ", error.response.status)
        if (error.response.status === 500) {
          errorMessage = "A user with that username already exists!";
        }
        else if (error.response.data && error.response.data.message) {
          errorMessage = error.response.data.message;
        }
      }

      setErrors((prev) => ({
        ...prev,
        general: errorMessage,
      }));
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Image Section */}
      <div className="hidden md:block md:w-1/2">
        <img
          src="/unsplash pics/signuppic.jpeg"
          alt="Healthy food and recipe browsing"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Form Section */}
      <div className="w-full md:w-1/2 bg-slate-800 p-8 flex items-center justify-center">
        <form onSubmit={handleSignup} className="w-full max-w-md space-y-6">
          <h2 className="text-3xl font-bold text-yellow-500 text-center mb-8">
            {isBusiness ? "Add your Business Account" : "Sign Up"}
          </h2>

          {!isBusiness ? (
            <div className="mb-4 text-center">
              <button
                type="button"
                onClick={toggleBusinessAccount}
                className="text-yellow-500 hover:text-yellow-400 underline"
              >
                Want to add a business? Click Here
              </button>
            </div>
          ) : (
            <div className="mb-4 text-center">
              <button
                type="button"
                onClick={() => setIsBusiness(false)}
                className="text-yellow-500 hover:text-yellow-400 underline"
              >
                Creating a personal account? Click here
              </button>
            </div>
          )}

          <div className="space-y-2">
            <input
              type="text"
              name="username"
              placeholder={"Username"}
              className="w-full bg-slate-700 border border-yellow-500/20 rounded-md px-4 py-3 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
              value={formData.username}
              onChange={handleChange}
            />
            {errors.username && (
              <p className="text-red-500 text-sm">{errors.username}</p>
            )}
          </div>

          <div className="space-y-2">
            <input
              type="email"
              name="email"
              placeholder={isBusiness ? "Business Email" : "Email"}
              className="w-full bg-slate-700 border border-yellow-500/20 rounded-md px-4 py-3 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
              value={formData.email}
              onChange={handleChange}
            />
            {errors.email && (
              <p className="text-red-500 text-sm">{errors.email}</p>
            )}
          </div>

          <div className="space-y-2">
            <input
              type="password"
              name="password"
              placeholder="Password"
              className="w-full bg-slate-700 border border-yellow-500/20 rounded-md px-4 py-3 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
              value={formData.password}
              onChange={handleChange}
            />
            {errors.password && (
              <p className="text-red-500 text-sm">{errors.password}</p>
            )}
          </div>

          <div className="space-y-2">
            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              className="w-full bg-slate-700 border border-yellow-500/20 rounded-md px-4 py-3 text-gray-100 placeholder-gray-400 focus:outline-none focus:border-yellow-500 transition-colors"
              value={formData.confirmPassword}
              onChange={handleChange}
            />
            {errors.confirmPassword && (
              <p className="text-red-500 text-sm">{errors.confirmPassword}</p>
            )}
          </div>

          {errors.general && (
            <p className="text-red-500 text-sm text-center">{errors.general}</p>
          )}

          {verificationSent && (
            <div className="bg-green-800 border border-green-500 rounded-md px-4 py-3 text-green-300 text-sm text-center">
              Account created! Check <span className="font-semibold text-green-200">{formData.email}</span> for a verification link before logging in.
            </div>
          )}

          <button
            type="submit"
            disabled={verificationSent}
            className="w-full bg-yellow-500 text-slate-900 rounded-md px-4 py-3 font-medium hover:bg-yellow-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {verificationSent ? "Verification Email Sent!" : isBusiness ? "Create Business Account" : "Sign Up"}
          </button>

          <div className="text-center text-sm">
            <span className="text-gray-400">Already have an account? </span>
            <Link to="/login"
              state={{ isBusiness: isBusiness }}
              className="text-yellow-500 hover:text-yellow-400">
              Login
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SignupPage;
