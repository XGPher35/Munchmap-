import React from 'react';

const EventsSection = ({ events, onToggleInterest, username }) => {
  return (
    <section className="bg-[#111827] text-white py-16 px-4">
      <div className="max-w-6xl mx-auto">
        <h2 className="text-3xl md:text-4xl font-bold text-yellow-500 mb-8 border-b border-gray-700 pb-4">
          Events
        </h2>
        <div className="flex flex-wrap gap-10">
          {events.map((event, index) => {
            const isFinished = new Date(event.date) < new Date(new Date().setHours(0,0,0,0));
            
            return (
              <div 
                key={event.id || index} 
                className={`bg-gray-800 shadow-lg rounded-xl overflow-hidden w-80 flex flex-col transition-all ${isFinished ? 'opacity-60 saturate-50' : 'opacity-100 hover:-translate-y-1'}`}
              >
                <div className="relative">
                  <img
                    src={event.picture ? `http://localhost:8000${event.picture}` : (event.image || "/unsplash pics/event1.jpg")}
                    alt={event.title}
                    className="w-full h-[12rem] object-cover"
                  />
                  {isFinished && (
                    <div className="absolute top-2 right-2 bg-red-600 text-white text-xs px-2 py-1 rounded font-bold shadow-md">
                      Finished
                    </div>
                  )}
                </div>
                <div className="p-4 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="text-xl text-left font-semibold text-white line-clamp-1">
                      {event.title}
                    </h3>
                    <p className="text-xs text-yellow-400 text-left mb-3">
                      {event.date ? new Date(event.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'TBD'} {event.time ? `at ${event.time}` : ''}
                    </p>
                    <p className="text-gray-300 text-left text-sm mt-1 line-clamp-3">
                      {event.description || 'Welcome to this event.'}
                    </p>
                  </div>
                  
                  {event.id && !isFinished && (
                    <div className="mt-4 pt-4 border-t border-gray-700">
                      <button 
                        className={`w-full py-2 rounded font-bold text-sm transition-colors ${event.user_interested ? 'bg-yellow-500 text-black shadow-md shadow-yellow-500/20' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'}`}
                        onClick={() => {
                          if (!username) {
                            alert("Please log in to express interest in events.");
                            return;
                          }
                          onToggleInterest(event.id);
                        }}
                      >
                        {event.user_interested ? '⭐ Interested' : '☆ Mark Interested'} 
                        {' '}({event.interested_count || 0})
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default EventsSection;