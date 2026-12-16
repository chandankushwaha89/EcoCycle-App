// API Base URL
const API_BASE_URL = 'http://localhost:5000/api';

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// Global variables
let currentUser = null;

// DOM Elements
const userName = document.getElementById('userName');
const userEmail = document.getElementById('userEmail');
const userInitials = document.getElementById('userInitials');
const userPoints = document.getElementById('userPoints');
const donationCount = document.getElementById('donationCount');
const receivedCount = document.getElementById('receivedCount');
const userRank = document.getElementById('userRank');
const logoutBtn = document.getElementById('logoutBtn');
const cityLeaderboardBtn = document.getElementById('cityLeaderboardBtn');
const globalLeaderboardBtn = document.getElementById('globalLeaderboardBtn');
const leaderboardContainer = document.getElementById('leaderboardContainer');

// Initialize page when DOM loads
document.addEventListener('DOMContentLoaded', function() {
    checkAuthentication();
    initializeEventListeners();
});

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
            await loadUserProfile();
            await loadCityLeaderboard(); // Load city leaderboard by default
        } else {
            // Redirect to login if not authenticated
            window.location.href = 'login-form/login-form.html';
        }
    } catch (error) {
        console.error('Authentication check failed:', error);
        window.location.href = 'login-form/login-form.html';
    }
}

// Load user profile data
function loadUserProfile() {
    if (!currentUser) return;

    // Update user profile information
    userName.textContent = currentUser.name || 'Not provided';
    userEmail.textContent = currentUser.email || 'Not provided';
    
    // Set user initials
    const initials = currentUser.name 
        ? currentUser.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)
        : 'U';
    userInitials.textContent = initials;
    
    // Update user stats
    userPoints.textContent = currentUser.points || 0;
    donationCount.textContent = currentUser.donationCount || 0;
    receivedCount.textContent = currentUser.receivedCount || 0;
}

// Initialize event listeners
function initializeEventListeners() {
    // Tab buttons
    if (cityLeaderboardBtn) {
        cityLeaderboardBtn.addEventListener('click', () => {
            setActiveTab('city');
            loadCityLeaderboard();
        });
    }
    
    if (globalLeaderboardBtn) {
        globalLeaderboardBtn.addEventListener('click', () => {
            setActiveTab('global');
            loadGlobalLeaderboard();
        });
    }
    
    // Logout button
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
}

// Set active tab
function setActiveTab(tab) {
    if (cityLeaderboardBtn && globalLeaderboardBtn) {
        cityLeaderboardBtn.classList.remove('active');
        globalLeaderboardBtn.classList.remove('active');
        
        if (tab === 'city') {
            cityLeaderboardBtn.classList.add('active');
        } else {
            globalLeaderboardBtn.classList.add('active');
        }
    }
}

// Load city-based leaderboard
async function loadCityLeaderboard() {
    if (!leaderboardContainer) return;
    
    try {
        leaderboardContainer.innerHTML = `
            <div class="loading-message">
                <div class="loading-spinner"></div>
                <p>Loading city leaderboards...</p>
            </div>
        `;
        
        const response = await axios.get(`${API_BASE_URL}/leaderboard/city`, {
            withCredentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.data.success) {
            displayCityLeaderboard(response.data.data);
            updateUserRank(response.data.data);
        } else {
            leaderboardContainer.innerHTML = '<div class="error-message">Failed to load leaderboard data.</div>';
        }
        
    } catch (error) {
        console.error('Error loading city leaderboard:', error);
        leaderboardContainer.innerHTML = '<div class="error-message">Failed to load city leaderboards. Please try again.</div>';
    }
}

// Load global leaderboard
async function loadGlobalLeaderboard() {
    if (!leaderboardContainer) return;
    
    try {
        leaderboardContainer.innerHTML = `
            <div class="loading-message">
                <div class="loading-spinner"></div>
                <p>Loading global leaderboard...</p>
            </div>
        `;
        
        const response = await axios.get(`${API_BASE_URL}/leaderboard/global`, {
            withCredentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        if (response.data.success) {
            displayGlobalLeaderboard(response.data.data);
            updateUserRankGlobal(response.data.data);
        } else {
            leaderboardContainer.innerHTML = '<div class="error-message">Failed to load leaderboard data.</div>';
        }
        
    } catch (error) {
        console.error('Error loading global leaderboard:', error);
        leaderboardContainer.innerHTML = '<div class="error-message">Failed to load global leaderboard. Please try again.</div>';
    }
}

// Display city-based leaderboard
function displayCityLeaderboard(cityData) {
    if (!cityData || Object.keys(cityData).length === 0) {
        leaderboardContainer.innerHTML = '<div class="no-items">No leaderboard data available yet. Start donating to see rankings!</div>';
        return;
    }
    
    let html = '<div class="city-leaderboards">';
    
    Object.entries(cityData).forEach(([cityName, users]) => {
        html += `
            <div class="city-leaderboard">
                <h3 class="city-title">🏙️ ${escapeHtml(cityName)}</h3>
                <div class="leaderboard-table">
                    <div class="leaderboard-header">
                        <span class="rank-col">Rank</span>
                        <span class="name-col">Name</span>
                        <span class="points-col">Points</span>
                        <span class="activity-col">Activity</span>
                    </div>
        `;
        
        users.forEach((user, index) => {
            const isCurrentUser = currentUser && currentUser.email === user.email;
            const rankEmoji = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${user.rank}`;
            
            html += `
                <div class="leaderboard-row ${isCurrentUser ? 'current-user' : ''}">
                    <span class="rank-col">${rankEmoji}</span>
                    <span class="name-col">${escapeHtml(user.name)}${isCurrentUser ? ' (You)' : ''}</span>
                    <span class="points-col">${user.points}</span>
                    <span class="activity-col">${user.donationCount}D / ${user.receivedCount}R</span>
                </div>
            `;
        });
        
        html += `
                </div>
            </div>
        `;
    });
    
    html += '</div>';
    leaderboardContainer.innerHTML = html;
}

// Display global leaderboard
function displayGlobalLeaderboard(users) {
    if (!users || users.length === 0) {
        leaderboardContainer.innerHTML = '<div class="no-items">No global leaderboard data available yet. Start donating to see rankings!</div>';
        return;
    }
    
    let html = `
        <div class="global-leaderboard">
            <h3 class="leaderboard-title">🌍 Global Top Performers</h3>
            <div class="leaderboard-table">
                <div class="leaderboard-header">
                    <span class="rank-col">Rank</span>
                    <span class="name-col">Name</span>
                    <span class="points-col">Points</span>
                    <span class="activity-col">Activity</span>
                </div>
    `;
    
    users.forEach((user, index) => {
        const isCurrentUser = currentUser && currentUser.email === user.email;
        const rankEmoji = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${user.rank}`;
        
        html += `
            <div class="leaderboard-row ${isCurrentUser ? 'current-user' : ''}">
                <span class="rank-col">${rankEmoji}</span>
                <span class="name-col">${escapeHtml(user.name)}${isCurrentUser ? ' (You)' : ''}</span>
                <span class="points-col">${user.points}</span>
                <span class="activity-col">${user.donationCount}D / ${user.receivedCount}R</span>
            </div>
        `;
    });
    
    html += `
            </div>
        </div>
    `;
    
    leaderboardContainer.innerHTML = html;
}

// Update user rank based on city leaderboard data
function updateUserRank(cityData) {
    if (!currentUser || !cityData) return;
    
    let userRankNumber = '--';
    
    // Find user's rank in their city
    Object.entries(cityData).forEach(([cityName, users]) => {
        const userIndex = users.findIndex(user => user.email === currentUser.email);
        if (userIndex !== -1) {
            userRankNumber = userIndex + 1;
        }
    });
    
    if (userRank) {
        userRank.textContent = userRankNumber === '--' ? '#--' : `#${userRankNumber}`;
    }
}

// Update user rank based on global leaderboard data
function updateUserRankGlobal(users) {
    if (!currentUser || !users) return;
    
    const userIndex = users.findIndex(user => user.email === currentUser.email);
    const userRankNumber = userIndex !== -1 ? userIndex + 1 : '--';
    
    if (userRank) {
        userRank.textContent = userRankNumber === '--' ? '#--' : `#${userRankNumber}`;
    }
}

// Handle logout
async function handleLogout() {
    try {
        await axios.post(`${API_BASE_URL}/auth/logout`, {}, {
            withCredentials: true,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        alert('Logged out successfully!');
        window.location.href = 'index.html';
        
    } catch (error) {
        console.error('Error logging out:', error);
        // Even if logout fails, redirect to home
        window.location.href = 'index.html';
    }
}
