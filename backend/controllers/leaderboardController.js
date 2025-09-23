import User from "../models/User.js";

// Get leaderboard data grouped by city
export const getLeaderboardByCity = async (req, res) => {
    try {
        const users = await User.find({
            'lastLocation.latitude': { $exists: true, $ne: null },
            'lastLocation.longitude': { $exists: true, $ne: null }
        })
        .select('name email points donationCount receivedCount lastLocation')
        .sort({ points: -1 });

        const cityGroups = {};
        
        users.forEach(user => {
            const lat = user.lastLocation?.latitude;
            const lng = user.lastLocation?.longitude;
            // Prefer stored city if available
            const cityName = user.lastLocation?.city && user.lastLocation.city.trim().length > 0
                ? user.lastLocation.city
                : (typeof lat === 'number' && typeof lng === 'number' ? getCityName(lat, lng) : 'Unknown');
            
            if (!cityGroups[cityName]) {
                cityGroups[cityName] = [];
            }
            
            cityGroups[cityName].push({
                name: user.name,
                email: user.email,
                points: user.points,
                donationCount: user.donationCount,
                receivedCount: user.receivedCount,
                totalActivity: user.donationCount + user.receivedCount
            });
        });

        // Sort users within each city by points
        Object.keys(cityGroups).forEach(city => {
            cityGroups[city].sort((a, b) => b.points - a.points);
            cityGroups[city].forEach((user, index) => {
                user.rank = index + 1;
            });
        });

        res.status(200).json({ success: true, data: cityGroups });

    } catch (error) {
        console.error('Error fetching leaderboard:', error);
        res.status(500).json({ success: false, message: 'Error fetching leaderboard data', error: error.message });
    }
};

// Simple function to generate city names based on coordinates (fallback)
function getCityName(lat, lng) {
    // Expanded list of major Indian cities with more precise coordinates
    const cities = [
        { name: "Mumbai", lat: 19.0760, lng: 72.8777 },
        { name: "Delhi", lat: 28.7041, lng: 77.1025 },
        { name: "Bangalore", lat: 12.9716, lng: 77.5946 },
        { name: "Chennai", lat: 13.0827, lng: 80.2707 },
        { name: "Kolkata", lat: 22.5726, lng: 88.3639 },
        { name: "Hyderabad", lat: 17.3850, lng: 78.4867 },
        { name: "Pune", lat: 18.5204, lng: 73.8567 },
        { name: "Ahmedabad", lat: 23.0225, lng: 72.5714 },
        { name: "Jaipur", lat: 26.9124, lng: 75.7873 },
        { name: "Surat", lat: 21.1702, lng: 72.8311 },
        { name: "Lucknow", lat: 26.8467, lng: 80.9462 },
        { name: "Kanpur", lat: 26.4499, lng: 80.3319 },
        { name: "Nagpur", lat: 21.1458, lng: 79.0882 },
        { name: "Indore", lat: 22.7196, lng: 75.8577 },
        { name: "Thane", lat: 19.2183, lng: 72.9781 },
        { name: "Bhopal", lat: 23.2599, lng: 77.4126 },
        { name: "Visakhapatnam", lat: 17.6868, lng: 83.2185 },
        { name: "Pimpri-Chinchwad", lat: 18.6298, lng: 73.7997 },
        { name: "Patna", lat: 25.5941, lng: 85.1376 },
        { name: "Vadodara", lat: 22.3072, lng: 73.1812 },
        { name: "Ghaziabad", lat: 28.6692, lng: 77.4538 },
        { name: "Ludhiana", lat: 30.9010, lng: 75.8573 },
        { name: "Agra", lat: 27.1767, lng: 78.0081 },
        { name: "Nashik", lat: 19.9975, lng: 73.7898 },
        { name: "Faridabad", lat: 28.4089, lng: 77.3178 },
        { name: "Meerut", lat: 28.9845, lng: 77.7064 },
        { name: "Rajkot", lat: 22.3039, lng: 70.8022 },
        { name: "Kalyan-Dombivali", lat: 19.2403, lng: 73.1305 },
        { name: "Vasai-Virar", lat: 19.4914, lng: 72.8054 },
        { name: "Varanasi", lat: 25.3176, lng: 82.9739 },
        { name: "Srinagar", lat: 34.0837, lng: 74.7973 },
        { name: "Aurangabad", lat: 19.8762, lng: 75.3433 },
        { name: "Dhanbad", lat: 23.7957, lng: 86.4304 },
        { name: "Amritsar", lat: 31.6340, lng: 74.8723 },
        { name: "Navi Mumbai", lat: 19.0330, lng: 73.0297 },
        { name: "Allahabad", lat: 25.4358, lng: 81.8463 },
        { name: "Ranchi", lat: 23.3441, lng: 85.3096 },
        { name: "Howrah", lat: 22.5958, lng: 88.2636 },
        { name: "Coimbatore", lat: 11.0168, lng: 76.9558 },
        { name: "Jabalpur", lat: 23.1815, lng: 79.9864 },
        { name: "Gwalior", lat: 26.2183, lng: 78.1828 },
        { name: "Vijayawada", lat: 16.5062, lng: 80.6480 },
        { name: "Jodhpur", lat: 26.2389, lng: 73.0243 },
        { name: "Madurai", lat: 9.9252, lng: 78.1198 },
        { name: "Raipur", lat: 21.2514, lng: 81.6296 },
        { name: "Kota", lat: 25.2138, lng: 75.8648 }
    ];

    // Use Haversine formula for more accurate distance calculation
    function calculateDistance(lat1, lng1, lat2, lng2) {
        const R = 6371; // Earth's radius in kilometers
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLng/2) * Math.sin(dLng/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    }

    let closestCity = cities[0];
    let minDistance = calculateDistance(lat, lng, cities[0].lat, cities[0].lng);

    cities.forEach(city => {
        const distance = calculateDistance(lat, lng, city.lat, city.lng);
        if (distance < minDistance) {
            minDistance = distance;
            closestCity = city;
        }
    });

    // If the closest city is more than 100km away, create a regional name
    if (minDistance > 100) {
        // Determine region based on coordinates
        if (lat >= 28 && lng >= 75) return "Northern India";
        if (lat >= 23 && lat < 28 && lng >= 70) return "Western India";
        if (lat >= 15 && lat < 23 && lng >= 75) return "Central India";
        if (lat >= 8 && lat < 15 && lng >= 75) return "Southern India";
        if (lat >= 20 && lng >= 85) return "Eastern India";
        if (lat >= 25 && lng < 75) return "North-Central India";
        return "Other Region";
    }

    return closestCity.name;
}

// Get top performers across all cities
export const getGlobalLeaderboard = async (req, res) => {
    try {
        const topUsers = await User.find({})
            .select('name email points donationCount receivedCount lastLocation')
            .sort({ points: -1 })
            .limit(20);

        const leaderboard = topUsers.map((user, index) => ({
            rank: index + 1,
            name: user.name,
            email: user.email,
            points: user.points,
            donationCount: user.donationCount,
            receivedCount: user.receivedCount,
            totalActivity: user.donationCount + user.receivedCount,
            city: user.lastLocation?.city && user.lastLocation.city.trim().length > 0
                    ? user.lastLocation.city
                    : (user.lastLocation?.latitude != null && user.lastLocation?.longitude != null
                        ? getCityName(user.lastLocation.latitude, user.lastLocation.longitude)
                        : 'Unknown')
        }));

        res.status(200).json({ success: true, data: leaderboard });

    } catch (error) {
        console.error('Error fetching global leaderboard:', error);
        res.status(500).json({ success: false, message: 'Error fetching global leaderboard data', error: error.message });
    }
};