{/* Recommended Section */ }

<div className="max-w-7xl px-4 py-12 relative top-36">
    <h2 className="text-xl font-semibold mb-6 -mt-10 bg-yellow-500 text-white inline-block px-6 py-2 rounded-full -ml-48">
        Take a look at our recommendations!
    </h2>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6  w-[580px] md:w-[1150px] -ml-52 mb-20">
        {tempRestaurants.map((restaurant, index) => (
            <Link to={`/restaurant/${restaurant.id}`} key={index}>
                <div
                    className=" text-black relative rounded-lg overflow-hidden shadow-md hover:shadow-xl transition-shadow"
                >
                    <img
                        src={restaurant.image}
                        alt={restaurant.name}
                        className="w-full h-60 object-cover"
                    />
                    <div className="p-4 absolute top-[160px] left-0 bg-black bg-opacity-50 text-white w-full">
                        <div className="flex justify-between items-center transform duration-300">
                            <div>
                                <h3 className="text-lg font-semibold text-white text-nowrap ">
                                    {restaurant.name}
                                </h3>
                                <p className="text-white">{restaurant.cuisine}</p>
                            </div>
                            <span className="text-sm text-white ">
                                <span className="text-yellow-500 mr-1 text-lg">★</span>
                                {restaurant.rating}
                            </span>
                        </div>
                    </div>
                </div>
            </Link>
        ))}
    </div>
</div>
</div >
    <div className="bg-[#252F38]">
        <div className="max-w-7xl mx-auto px-4 py-12 ">
            <div className="flex justify-center mb-8 ">
                <h2 className="text-xl font-semibold bg-yellow-500 text-white px-8 py-2 rounded-full">