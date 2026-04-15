import React from 'react';

const RestaurantStatus = ({ hours }) => {
    if (!hours) {
        return <span className="text-gray-400">Hours not available</span>;
    }

    const getCurrentDay = () => {
        const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        return days[new Date().getDay()];
    };

    const isCurrentlyOpen = () => {
        const currentDay = getCurrentDay();
        const todayHours = hours[currentDay];

        if (!todayHours || todayHours === "0:0-0:0" || todayHours === "nan") return false;

        const [openTime, closeTime] = todayHours.split('-');
        const [openHour, openMinute] = openTime.split(':').map(Number);
        const [closeHour, closeMinute] = closeTime.split(':').map(Number);

        const now = new Date();
        const currentTotal = now.getHours() * 60 + now.getMinutes();
        const openTotal = openHour * 60 + openMinute;
        const closeTotal = closeHour * 60 + closeMinute;

        // Crosses midnight (e.g. 9:0-2:0)
        if (closeTotal < openTotal) {
            return currentTotal >= openTotal || currentTotal <= closeTotal;
        }

        return currentTotal >= openTotal && currentTotal <= closeTotal;
    };
    // console.log("Current time:", new Date().toLocaleTimeString());

    const status = isCurrentlyOpen();

    const formatNextOpeningTime = (hours, currentDay) => {
        const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        let currentIndex = days.indexOf(currentDay);

        // Check next 7 days (in case closed for multiple days)
        for (let i = 0; i < 7; i++) {
            const checkIndex = (currentIndex + i) % 7;
            const day = days[checkIndex];
            const dayHours = hours[day];

            if (dayHours && dayHours !== "0:0-0:0" && dayHours !== "nan") {
                const [openTime] = dayHours.split('-');
                const [openHour, openMinute] = openTime.split(':');
                const hourNum = Number(openHour);
                const displayHours = hourNum % 12 || 12;
                const period = hourNum >= 12 ? 'PM' : 'AM';
                const formattedMinutes = String(openMinute).padStart(2, '0');

                if (i === 0) {
                    return `today ${displayHours}:${formattedMinutes} ${period}`;
                } else if (i === 1) {
                    return `tomorrow ${displayHours}:${formattedMinutes} ${period}`;
                } else {
                    return `${day.charAt(0).toUpperCase() + day.slice(1)} ${displayHours}:${formattedMinutes} ${period}`;
                }
            }
        }

        return "soon";
    };

    return (
        <div className="flex items-center gap-2">
            <span
                className={`w-2.5 h-2.5 rounded-full ${status ? 'bg-green-500 animate-pulse' : 'bg-gray-300'
                    }`}
            />

            {status ? (
                <span className="text-sm font-semibold text-green-600">
                    Open now
                </span>
            ) : (
                <span className="text-sm font-medium text-gray-500">
                    Opens {formatNextOpeningTime(hours, getCurrentDay())}
                </span>
            )}
        </div>
    );
};

export default RestaurantStatus;