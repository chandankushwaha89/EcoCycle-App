import User from "../models/User.js";
import { signupSchema, loginSchema } from "../validators/authValidator.js";
import generateToken from "../utils/generateToken.js";

export const signup = async (req, res) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message });
    }
    const { name, email, phone, password } = parsed.data;

    const existingUser = await User.findOne({ $or: [{ email }, { phone }] });
    if (existingUser) {
        return res.status(400).json({ message: "Email or Phone Number already exists" });
    }

    const user = await User.create({ name, email, phone, password });
    const token = generateToken(user._id);

    // Set token as HTTP-only cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });

        res.status(201).json({
            message: "User Registered Successfully",
            user: { id: user._id, name: user.name, email: user.email, phone: user.phone, donationCount: user.donationCount || 0, points: user.points || 0 }
        });
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};

export const login = async (req, res) => {
    try {
        const parsed = loginSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({ message: parsed.error.issues[0].message });
        }
        const { email, password } = parsed.data;

        const user = await User.findOne({ email });
        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({ message: 'Invalid email or password' });
        }
        
        const token = generateToken(user._id);

        // Set token as HTTP-only cookie
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production', // Use secure cookies in production
            sameSite: 'lax',
            maxAge: 24 * 60 * 60 * 1000 // 24 hours
        });

        res.status(200).json({
            message: "Login Successful",
            user: { id: user._id, name: user.name, email: user.email, phone: user.phone, donationCount: user.donationCount || 0, receivedCount: user.receivedCount || 0, points: user.points || 0 }
        });
    } catch (error) {
        res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

export const logout = async (req, res) => {
    try {
        // Clear the token cookie
        res.clearCookie('token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax'
        });

        res.status(200).json({
            message: "Logout Successful"
        });
    } catch (error) {
        res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

export const verifyAuth = async (req, res) => {
    try {
        // If we reach here, the auth middleware has already verified the token
        // and set req.userId
        const user = await User.findById(req.userId).select('-password');
        
        if (!user) {
            return res.status(401).json({ 
                isAuthenticated: false, 
                message: "User not found" 
            });
        }

        res.status(200).json({
            isAuthenticated: true,
            user: { 
                id: user._id, 
                name: user.name, 
                email: user.email,
                phone: user.phone,
                donationCount: user.donationCount || 0,
                receivedCount: user.receivedCount || 0,
                points: user.points || 0
            }
        });
    } catch (error) {
        res.status(500).json({ 
            isAuthenticated: false,
            message: "Internal Server Error", 
            error: error.message 
        });
    }
};

export const updateLocation = async (req, res) => {
    try {
        const { latitude, longitude, city, state, country } = req.body;
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return res.status(400).json({ message: 'latitude and longitude must be finite numbers' });
        }
        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
            return res.status(400).json({ message: 'latitude or longitude out of bounds' });
        }

        const user = await User.findById(req.userId);
        if (!user) return res.status(404).json({ message: 'User not found' });

        // Auto-determine city if not provided
        let determinedCity = city;
        if (!city || city.trim().length === 0) {
            determinedCity = getCityNameFromCoordinates(latitude, longitude);
        }

        user.lastLocation = {
            latitude,
            longitude,
            city: determinedCity,
            state: typeof state === 'string' ? state : user.lastLocation?.state || null,
            country: typeof country === 'string' ? country : user.lastLocation?.country || 'India',
            updatedAt: new Date()
        };
        await user.save();

        return res.json({ 
            message: 'Location updated',
            city: determinedCity 
        });
    } catch (err) {
        console.error('updateLocation error', err);
        return res.status(500).json({ message: err.message });
    }
};

// Helper function to determine city from coordinates
function getCityNameFromCoordinates(lat, lng) {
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
        { name: "Patna", lat: 25.5941, lng: 85.1376 },
        { name: "Vadodara", lat: 22.3072, lng: 73.1812 },
        { name: "Ghaziabad", lat: 28.6692, lng: 77.4538 },
        { name: "Ludhiana", lat: 30.9010, lng: 75.8573 },
        { name: "Agra", lat: 27.1767, lng: 78.0081 },
        { name: "Nashik", lat: 19.9975, lng: 73.7898 },
        { name: "Faridabad", lat: 28.4089, lng: 77.3178 },
        { name: "Meerut", lat: 28.9845, lng: 77.7064 },
        { name: "Rajkot", lat: 22.3039, lng: 70.8022 },
        { name: "Varanasi", lat: 25.3176, lng: 82.9739 },
        { name: "Srinagar", lat: 34.0837, lng: 74.7973 },
        { name: "Aurangabad", lat: 19.8762, lng: 75.3433 },
        { name: "Amritsar", lat: 31.6340, lng: 74.8723 },
        { name: "Navi Mumbai", lat: 19.0330, lng: 73.0297 },
        { name: "Allahabad", lat: 25.4358, lng: 81.8463 },
        { name: "Ranchi", lat: 23.3441, lng: 85.3096 },
        { name: "Coimbatore", lat: 11.0168, lng: 76.9558 },
        { name: "Vijayawada", lat: 16.5062, lng: 80.6480 },
        { name: "Jodhpur", lat: 26.2389, lng: 73.0243 },
        { name: "Madurai", lat: 9.9252, lng: 78.1198 },
        { name: "Raipur", lat: 21.2514, lng: 81.6296 }
    ];

    // Use Haversine formula for accurate distance calculation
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

    // If the closest city is more than 50km away, use regional names
    if (minDistance > 50) {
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