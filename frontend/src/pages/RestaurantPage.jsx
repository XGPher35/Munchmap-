//UNIMPLEMENTED: FOR TEST ONLY.

import { ArrowLeft, Star, ArrowDown, Dice1 } from "lucide-react";

const RestaurantCard = () => {
  return (
    <div className="bg-gray-900 min-h-screen flex flex-col text-white px-6 py-8 lg:px-10">
      {/* Header */}
      <div className="flex items-center space-x-3">
        <ArrowLeft
          className="text-white cursor-pointer hover:text-yellow-400 transition-all"
          size={28}
        />
        <h1 className="text-yellow-400 text-3xl font-bold">MunchMap</h1>
      </div>

      {/* Main Content */}
      <div className="flex flex-col lg:flex-row justify-between items-center mt-10">
        {/* Text Content */}
        <div className="text-left max-w-lg space-y-3">
          <h2 className="text-yellow-400 text-5xl font-bold">House 5</h2>
          <p className="text-lg text-gray-300">
            True Artisans Cafe, Italian Food
          </p>
          <p className="text-gray-400">Jhamsikhel, Lalitpur</p>


          {/* Rating */}
          <div className="flex items-center bg-yellow-500 text-gray-900 px-4 py-1.5 rounded-full mt-4 w-fit shadow-md">
            <span className="text-lg font-semibold">4.2</span>
            <Star className="ml-2 fill-current" size={18} />
          </div>
        </div>

        {/* Image Section */}
        <div className="mt-6 lg:mt-0 border-4 border-yellow-500 p-2 rounded-lg shadow-lg">
          <img
            src="/unsplash pics/house 5.jpg"
            alt="Restaurant"
            className="w-80 h-70 object-cover rounded-md"
          />
        </div>
      </div>

      <div className="flex items-center bg-green-700 text-gray-700 px-4 py-1.5 rounded-full mt-4 w-fit shadow-md">
        <span className="text-lg font-semibold">4.5</span>
        <Star className="ml-2 fill-current" size={18} />
      </div>

      {/* Scroll Down Button */}
      <div className="flex justify-center mt-16">
        <div className="bg-yellow-500 p-4 rounded-full cursor-pointer shadow-lg hover:scale-105 transition-all">
          <ArrowDown className="text-gray-900" size={36} />
        </div>
      </div>
    </div>
  );
};

export default RestaurantCard;
