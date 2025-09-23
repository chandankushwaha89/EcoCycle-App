// API Base URL
const API_BASE_URL = 'http://localhost:5000/api';

// Global variables
let currentUser = null;
let userLocation = null;
let map = null;
let userMarker = null;
let pinnedLocation = null;

// pointer icon for the map
const customIcon = L.divIcon({
    className: 'custom-pin',
    html: `<div class="pin"></div>
           <div class="pin-effect"></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30]
});

// Add custom CSS for the pointer
const customStyle = document.createElement('style');
customStyle.textContent = `
    .custom-pin {
        position: relative;
    }
    .pin {
        width: 30px;
        height: 30px;
        border-radius: 50% 50% 50% 0;
        background: #00a1ff;
        position: absolute;
        transform: rotate(-45deg);
        left: 50%;
        top: 50%;
        margin: -15px 0 0 -15px;
        animation-name: bounce;
        animation-duration: 1s;
        animation-fill-mode: both;
    }
    .pin::after {
        content: '';
        width: 14px;
        height: 14px;
        margin: 8px 0 0 8px;
        background: #fff;
        position: absolute;
        border-radius: 50%;
    }
    .pin-effect {
        width: 14px;
        height: 14px;
        position: absolute;
        bottom: -7px;
        left: 8px;
        background: rgba(0, 161, 255, 0.2);
        border-radius: 50%;
        animation: pulsate 1s ease-out infinite;
    }
    @keyframes bounce {
        0% { opacity: 0; transform: rotate(-45deg) translate(0, -20px); }
        60% { opacity: 1; transform: rotate(-45deg) translate(0, 4px); }
        80% { transform: rotate(-45deg) translate(0, -2px); }
        100% { transform: rotate(-45deg) translate(0, 0); }
    }
    @keyframes pulsate {
        0% { transform: scale(0.1); opacity: 0; }
        50% { opacity: 1; }
        100% { transform: scale(1.2); opacity: 0; }
    }
`;
document.head.appendChild(customStyle);

// Initialize when page loads
document.addEventListener('DOMContentLoaded', function() {
    checkAuthentication();
    initializeEventListeners();
    setTimeout(initializeMap, 1000);
    // Load received items on page load
    loadReceivedItems();
});

// Load items the user has received (items where claimedBy == currentUser._id)
async function loadReceivedItems() {
    if (!currentUser || !currentUser._id) return;
    
    const container = document.getElementById('receivedItems');
    if (!container) return;
    
    try {
        container.innerHTML = '<div class="loading">Loading received items...</div>';
        
        const resp = await axios.get(`${API_BASE_URL}/items?claimedBy=${currentUser._id}`, { 
            withCredentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        const items = resp.data.items || [];
        if (items.length === 0) {
            container.innerHTML = '<div class="no-items">You have not received any items yet.</div>';
            return;
        }

        const formatTimeAgo = (date) => {
            const days = Math.floor((new Date() - new Date(date)) / (1000 * 60 * 60 * 24));
            if (days === 0) return 'Today';
            if (days === 1) return 'Yesterday';
            if (days < 7) return `${days} days ago`;
            if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
            if (days < 365) return `${Math.floor(days / 30)} months ago`;
            return `${Math.floor(days / 365)} years ago`;
        };

        container.innerHTML = items.map(item => {
            const imageUrl = item.images && item.images[0] ? 
                `${API_BASE_URL.replace('/api','')}${item.images[0].replace('/api','')}` : '';

            const locationStr = item.location?.coordinates ? 
                `${item.location.coordinates[1].toFixed(4)}, ${item.location.coordinates[0].toFixed(4)}` : 
                'Location not available';

            const receivedDate = item.claimedAt || item.updatedAt || item.createdAt;
            const timeAgo = formatTimeAgo(receivedDate);

            return `
                <div class="card received-item">
                    ${imageUrl ? `
                        <div class="image-container">
                            <img src="${imageUrl}" alt="${item.itemName}" class="product-img">
                            <span class="received-badge">✅ Received ${timeAgo}</span>
                            <div class="received-overlay">Successfully Claimed</div>
                        </div>
                    ` : '<div class="no-image">No Image Available</div>'}
                    
                    <div class="card-content">
                        <h3>${item.itemName}</h3>
                        <div class="item-details">
                            <p><strong>Category:</strong> ${item.category}</p>
                            <p><strong>Received:</strong> ${timeAgo}</p>
                            <p><strong>From:</strong> ${item.ownerName || 'Anonymous'}</p>
                            <p><strong>Location:</strong> ${locationStr}</p>
                            ${item.description ? `<p class="item-description">${item.description}</p>` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Add styles for received items
        const style = document.createElement('style');
        style.textContent = `
            .received-item {
                display: flex;
                flex-direction: column;
                gap: 15px;
                padding: 15px;
                border: 1px solid #e0e0e0;
                border-radius: 8px;
                background: white;
                box-shadow: 0 2px 4px rgba(0,0,0,0.1);
            }
            .image-container {
                position: relative;
                width: 100%;
            }
            .product-img {
                width: 100%;
                height: 200px;
                object-fit: cover;
                border-radius: 4px;
            }
            .received-badge {
                position: absolute;
                top: 10px;
                right: 10px;
                background: #4CAF50;
                color: white;
                padding: 6px 12px;
                border-radius: 20px;
                font-size: 12px;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                z-index: 2;
            }
            .received-overlay {
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(76, 175, 80, 0.1);
                display: flex;
                align-items: center;
                justify-content: center;
                color: #4CAF50;
                font-weight: bold;
                font-size: 18px;
                text-shadow: 0 1px 2px rgba(255,255,255,0.8);
                border: 2px solid #4CAF50;
                border-radius: 4px;
            }
            .item-details {
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .item-details p {
                margin: 0;
                font-size: 14px;
            }
            .item-description {
                margin-top: 10px;
                font-style: italic;
                color: #666;
            }
            .no-image {
                height: 200px;
                background: #f5f5f5;
                display: flex;
                align-items: center;
                justify-content: center;
                color: #666;
                border-radius: 4px;
            }
        `;
        document.head.appendChild(style);

    } catch (err) {
        container.innerHTML = '<div class="error">Failed to load received items. Please try again.</div>';
    }
}

// Check if user is authenticated
async function checkAuthentication() {
    try {
        const response = await axios.get(`${API_BASE_URL}/auth/verify`, {
            withCredentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        });

        if (response.data.isAuthenticated) {
            currentUser = response.data.user;
            await Promise.all([
                getCurrentLocation(),
                loadReceivedItems() // Load received items right after auth
            ]);
        } else {
            window.location.href = 'login-form/login-form.html';
        }
    } catch (error) {
        const receivedItems = document.getElementById('receivedItems');
        if (receivedItems) {
            receivedItems.innerHTML = '<div class="error">Authentication failed. Please try logging in again.</div>';
        }
        window.location.href = 'login-form/login-form.html';
    }
}

// Initialize map
function initializeMap() {
    console.log('Initializing map...');
    
    // Use userLocation if available, otherwise use a default location (e.g., New Delhi)
    const defaultLocation = { latitude: 28.6139, longitude: 77.2090 };
    const mapLocation = userLocation || defaultLocation;

    // Initialize map with zoom controls
    map = L.map('map', {
        center: [mapLocation.latitude, mapLocation.longitude],
        zoom: 13,
        zoomControl: true,
        doubleClickZoom: true
    });

    // Add OpenStreetMap tiles with better zoom handling
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        minZoom: 3,
        maxZoom: 19
    }).addTo(map);

    // Add scale control
    L.control.scale().addTo(map);

    // Add user marker if we have GPS location
    if (userLocation) {
        userMarker = L.marker([userLocation.latitude, userLocation.longitude], {
            icon: customIcon,
            draggable: true,
            autoPan: true
        }).addTo(map)
          .bindPopup('Your location<br>Drag to adjust')
          .openPopup();

        // Handle marker drag
        userMarker.on('dragend', async function(event) {
            const marker = event.target;
            const newPosition = marker.getLatLng();
            await pinLocationOnMap(newPosition.lat, newPosition.lng);
        });
    }

    // Add click event listener for pinning location
    map.on('click', function(e) {
        console.log('Map clicked, Coordinates:', e.latlng.lat, e.latlng.lng);
        pinLocationOnMap(e.latlng.lat, e.latlng.lng);
    });
}

// Get current location
async function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject('Geolocation not supported');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (position) => {
                userLocation = {
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                };
                resolve(userLocation);
            },
            (error) => {
                console.error('Geolocation error:', error);
                reject(error);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 300000
            }
        );
    });
}

// Pin location on map
async function pinLocationOnMap(lat, lng) {
    console.log('pinLocationOnMap called with:', lat, lng);
    try {
        const address = await reverseGeocode(lat, lng);
        
        pinnedLocation = {
            latitude: lat,
            longitude: lng,
            address: address
        };
        
        if (map) {
            if (userMarker) {
                map.removeLayer(userMarker);
            }
            
            userMarker = L.marker([lat, lng], {
                icon: customIcon,
                draggable: true,
                autoPan: true
            }).addTo(map)
              .bindPopup('Your location<br>Drag to adjust')
              .openPopup();
            
            userMarker.on('dragend', async function(event) {
                const marker = event.target;
                const newPosition = marker.getLatLng();
                await pinLocationOnMap(newPosition.lat, newPosition.lng);
            });
            
            map.setView([lat, lng], 15);
        }
        
        // Store the location for form submission
        document.getElementById('searchForm').dataset.lat = lat;
        document.getElementById('searchForm').dataset.lon = lng;
        
    } catch (error) {
        console.error('Error pinning location:', error);
        alert('Failed to set location. Please try again.');
    }
}

// Reverse geocoding
async function reverseGeocode(lat, lng) {
    try {
        const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);
        const data = await response.json();
        
        if (data.city && data.principalSubdivision && data.countryName) {
            return `${data.city}, ${data.principalSubdivision}, ${data.countryName}`;
        } else if (data.locality && data.principalSubdivision) {
            return `${data.locality}, ${data.principalSubdivision}`;
        }
        return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    } catch (error) {
        console.error('Reverse geocoding error:', error);
        return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    }
}

// Handle form submission
async function handleSearch(event) {
    event.preventDefault();
    
    const form = event.target;
    const lat = form.dataset.lat || (userLocation ? userLocation.latitude : null);
    const lon = form.dataset.lon || (userLocation ? userLocation.longitude : null);
    
    if (!lat || !lon) {
        alert('Please set your location first');
        return;
    }
    
    const formData = new FormData(form);
    const searchData = {
        itemName: formData.get('itemName'),
        category: formData.get('category'),
        gender: formData.get('gender'),
        location: {
            lat: parseFloat(lat),
            lon: parseFloat(lon)
        }
    };
    
    try {
        const recommendedContainer = document.getElementById('recommendedItems');
        const matchedContainer = document.getElementById('matchedItems');
        if (recommendedContainer) recommendedContainer.innerHTML = '<div class="loading">Searching...</div>';
        if (matchedContainer) matchedContainer.innerHTML = '<div class="loading">Searching...</div>';

        if (!searchData.location || (!searchData.location.lat && !searchData.location.lon)) {
            throw new Error('Please set your location on the map before searching');
        }

        console.log('Sending search request:', searchData);
        const response = await axios.post(`${API_BASE_URL}/match`, searchData, {
            withCredentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        console.log('Search response:', response.data);
        if (!response.data || !response.data.results) {
            console.error('Invalid response format:', response.data);
            alert('Server returned an invalid response format');
            return;
        }

        if (response.data.results.length === 0) {
            console.log('No results found. Query:', response.data.query);
            alert('No matching items found in your area. Try adjusting your search criteria or increasing the search radius.');
            return;
        }
        
        // Log breakdown of results
        const distances = response.data.results.map(r => r.breakdown.distKm);
        console.log('Result distances (km):', distances);
        console.log('Total candidates:', response.data.totalCandidates);
        
        displayResults(response.data.results);
    } catch (error) {
        console.error('Search error:', error.response?.data || error);
        alert(error.response?.data?.message || 'Error searching for items. Please try again.');
    }
}

// Display search results
function displayResults(results) {
    const matchedContainer = document.getElementById('matchedItems');
    const recommendedContainer = document.getElementById('recommendedItems');
    
    if (!results || results.length === 0) {
        if (matchedContainer) matchedContainer.innerHTML = '<div class="no-items">No nearby matches found</div>';
        if (recommendedContainer) recommendedContainer.innerHTML = '<div class="no-items">No recommendations found</div>';
        return;
    }
    
    console.log('Processing results:', results);
    
    // Separate items based on 5km threshold
    const matchedItems = results.filter(result => result.breakdown.distKm <= 5); // Items within 5km
    const recommendedItems = results.filter(result => result.breakdown.distKm > 5); // Items beyond 5km
    
    console.log('Matched items:', matchedItems.length);
    console.log('Recommended items:', recommendedItems.length);
    
    // Display matched items
    if (matchedContainer) {
        if (matchedItems.length > 0) {
            matchedContainer.innerHTML = matchedItems.map(result => {
                const { donor, combinedScore, breakdown } = result;
                const imageUrl = donor.images && donor.images[0] ? 
                    `${API_BASE_URL.replace('/api', '')}${donor.images[0].replace('/api', '')}` : '';
                return `
                    <div class="card">
                        ${imageUrl ? 
                            `<img src="${imageUrl}" alt="${donor.itemName}" class="product-img">` : 
                            '<div class="no-image">No Image</div>'}
                        <h3>${donor.itemName}</h3>
                        <p><strong>Category:</strong> ${donor.category}</p>
                        <p><strong>Distance:</strong> ${breakdown.distKm.toFixed(1)} km away</p>
                        <p><span class="match-score">${(combinedScore * 100).toFixed(0)}% Match</span></p>
                        ${donor.priority ? '<p class="urgent-badge">🚨 URGENT</p>' : ''}
                        <div class="card-actions">
                            <button class="accept-btn" data-item-id="${donor._id}">Accept</button>
                            <button class="pass-btn" data-item-id="${donor._id}">Pass</button>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            matchedContainer.innerHTML = '<div class="no-items">No nearby matches found</div>';
        }
    }
    
    // Display recommended items
    if (recommendedContainer) {
        if (recommendedItems.length > 0) {
            recommendedContainer.innerHTML = recommendedItems.map(result => {
                const { donor, combinedScore, breakdown } = result;
                const imageUrl = donor.images && donor.images[0] ? 
                    `${API_BASE_URL.replace('/api', '')}${donor.images[0].replace('/api', '')}` : '';
                return `
                    <div class="card">
                        ${imageUrl ? 
                            `<img src="${imageUrl}" alt="${donor.itemName}" class="product-img">` : 
                            '<div class="no-image">No Image</div>'}
                        <h3>${donor.itemName}</h3>
                        <p><strong>Category:</strong> ${donor.category}</p>
                        <p><strong>Distance:</strong> ${breakdown.distKm.toFixed(1)} km away</p>
                        <p><span class="match-score">${(combinedScore * 100).toFixed(0)}% Match</span></p>
                        ${donor.priority ? '<p class="urgent-badge">🚨 URGENT</p>' : ''}
                        <div class="card-actions">
                            <button class="accept-btn" data-item-id="${donor._id}">Accept</button>
                            <button class="pass-btn" data-item-id="${donor._id}">Pass</button>
                        </div>
                    </div>
                `;
            }).join('');
        } else {
            recommendedContainer.innerHTML = '<div class="no-items">No recommendations found</div>';
        }
    }

    // Refresh received items
    loadReceivedItems();
}

// Create item card HTML
function createItemCard(result, options = {}) {
    const { donor, combinedScore, breakdown } = result;
    // Try to show a readable location if available
    let locationStr = '';
    if (donor.location && donor.location.address) {
        locationStr = donor.location.address;
    } else if (donor.location && Array.isArray(donor.location.coordinates)) {
        locationStr = `${donor.location.coordinates[1]?.toFixed(4) || ''}, ${donor.location.coordinates[0]?.toFixed(4) || ''}`;
    }
    
    // Handle image URL properly
    const imageUrl = donor.images && donor.images[0] ? 
        `${API_BASE_URL.replace('/api', '')}${donor.images[0].replace('/api', '')}` : '';
        
    return `
        <div class="card">
            ${imageUrl ? 
                `<img src="${imageUrl}" alt="${donor.itemName}" class="product-img">` :
                '<div class="no-image">No Image</div>'}
            <h3>${donor.itemName}${locationStr ? ` <span class='location-in-name'>(${locationStr})</span>` : ''}</h3>
            <p><strong>Category:</strong> ${donor.category}</p>
            <p><strong>Distance:</strong> ${breakdown.distKm.toFixed(1)} km away</p>
            <p><span class="score-badge">${(combinedScore * 100).toFixed(0)}% Match</span></p>
            ${donor.priority ? '<p class="urgent-badge">🚨 URGENT</p>' : ''}
            <div class="card-actions">
                ${options.hideActions ? '' : `<button class="accept-btn" data-item-id="${donor._id}">Accept</button>
                <button class="pass-btn" data-item-id="${donor._id}">Pass</button>`}
            </div>
        </div>
    `;
}

// Render received items (simple cards, no accept/pass and show received badge)
function displayReceivedItems(items) {
    const container = document.getElementById('receivedItems');
    if (!container) return;
    if (!items || items.length === 0) {
        container.innerHTML = '<div class="no-items">You have not received any items yet.</div>';
        return;
    }

    container.innerHTML = items.map(donor => {
        let locationStr = '';
        if (donor.location && donor.location.address) {
            locationStr = donor.location.address;
        } else if (donor.location && Array.isArray(donor.location.coordinates)) {
            locationStr = `${donor.location.coordinates[1]?.toFixed(4) || ''}, ${donor.location.coordinates[0]?.toFixed(4) || ''}`;
        }
        const imageUrl = donor.images && donor.images.length ? `${API_BASE_URL.replace('/api', '')}${donor.images[0].replace('/api','')}` : '';
        
        // Calculate time since claimed
        const claimedDate = donor.claimedAt ? new Date(donor.claimedAt) : new Date(donor.updatedAt || donor.createdAt);
        const timeAgo = Math.floor((new Date() - claimedDate) / (1000 * 60 * 60 * 24)); // days ago
        
        return `
            <div class="card">
                ${imageUrl ? `<img src="${imageUrl}" alt="${donor.itemName}" class="product-img">` : ''}
                <h3>${donor.itemName}${locationStr ? ` <span class='location-in-name'>(${locationStr})</span>` : ''} <span class="received-badge">✅ Received</span></h3>
                <p><strong>Category:</strong> ${donor.category}</p>
                <p><strong>Received:</strong> ${timeAgo === 0 ? 'Today' : timeAgo === 1 ? 'Yesterday' : `${timeAgo} days ago`}</p>
                <p>Donor: ${donor.ownerName || donor.ownerId || 'Unknown'}</p>
                ${donor.description ? `<p class="item-description">${donor.description}</p>` : ''}
            </div>
        `;
    }).join('');
}

// Initialize event listeners
function initializeEventListeners() {
    // Search form
    const searchForm = document.getElementById('searchForm');
    if (searchForm) {
        searchForm.addEventListener('submit', handleSearch);
    }
    
    // Refresh location button
    const refreshLocationBtn = document.getElementById('refreshLocationBtn');
    if (refreshLocationBtn) {
        refreshLocationBtn.addEventListener('click', async () => {
            try {
                await getCurrentLocation();
                if (userLocation) {
                    pinLocationOnMap(userLocation.latitude, userLocation.longitude);
                }
            } catch (error) {
                console.error('Error refreshing location:', error);
                alert('Failed to refresh location. Please try again.');
            }
        });
    }
    
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await axios.post(`${API_BASE_URL}/auth/logout`, {}, {
                    withCredentials: true,
                    headers: {
                        'Content-Type': 'application/json'
                    }
                });
                window.location.href = 'index.html';
            } catch (error) {
                console.error('Logout error:', error);
                window.location.href = 'index.html';
            }
        });
    }

    // Accept match (event delegation for dynamic cards)
    document.addEventListener('click', async (e) => {
        const acceptBtn = e.target.closest('.accept-btn');
        if (!acceptBtn) return;

        const itemId = acceptBtn.dataset.itemId;
        if (!itemId) return;

        if (!confirm('Accept this item and notify donor? This will mark the item as claimed and reward the donor.')) return;

        acceptBtn.disabled = true;
        acceptBtn.textContent = 'Processing...';

        try {
            const resp = await axios.post(`${API_BASE_URL}/match/accept`, { itemId }, {
                withCredentials: true,
                headers: { 'Content-Type': 'application/json' }
            });

            // Update UI: mark card as claimed
            const card = acceptBtn.closest('.card');
            if (card) {
                card.querySelector('.card-actions').innerHTML = '<span class="claimed-badge">✅ Claimed</span>';
            }

            // Show donor/receiver contact details returned from server
            const { donor, receiver } = resp.data;
            let msg = 'Match accepted. Donor rewarded.';
            if (donor) msg += `\nDonor: ${donor.name} ${donor.phone ? `(${donor.phone})` : ''} ${donor.email ? `<${donor.email}>` : ''}`;
            if (receiver) msg += `\nYour contact shared with donor: ${receiver.name} ${receiver.phone ? `(${receiver.phone})` : ''} ${receiver.email ? `<${receiver.email}>` : ''}`;
            
            // Update received items list
            await loadReceivedItems();
            
            // Show success message
            alert(msg.replace(/<|>/g, ''));

            // Update auth info
            try { await axios.get(`${API_BASE_URL}/auth/verify`, { withCredentials: true }); } catch (err) {}
        } catch (err) {
            console.error('Error accepting match:', err);
            alert(err?.response?.data?.message || 'Failed to accept match');
            acceptBtn.disabled = false;
            acceptBtn.textContent = 'Accept';
        }
    });

    // Pass match (event delegation)
    document.addEventListener('click', async (e) => {
        const passBtn = e.target.closest('.pass-btn');
        if (!passBtn) return;
        const itemId = passBtn.dataset.itemId;
        if (!itemId) return;

        passBtn.disabled = true;
        passBtn.textContent = 'Passing...';

        try {
            await axios.post(`${API_BASE_URL}/match/pass`, { itemId }, { withCredentials: true, headers: { 'Content-Type': 'application/json' } });
            // Remove card from UI
            const card = passBtn.closest('.card');
            if (card) card.remove();
        } catch (err) {
            console.error('Error passing item:', err);
            alert(err?.response?.data?.message || 'Failed to pass item');
            passBtn.disabled = false;
            passBtn.textContent = 'Pass';
        }
    });
}
