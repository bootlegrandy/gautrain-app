// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GOODTV AUTHENTICATION MODULE
// Handles user login, session management, and auth state
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const AUTH_STATE = {
    isAuthenticated: false,
    user: null,
    token: null
};

// Check if user is authenticated
function isAuthenticated() {
    const token = localStorage.getItem('authToken');
    const username = localStorage.getItem('username');
    
    if (token && username) {
        AUTH_STATE.isAuthenticated = true;
        AUTH_STATE.token = token;
        AUTH_STATE.user = {
            id: localStorage.getItem('userId'),
            username: username
        };
        return true;
    }
    
    return false;
}

// Login user
async function login(username, email = '') {
    try {
        console.log('🔐 Logging in:', username);
        
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, email })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Store auth data
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('userId', data.user.id);
            localStorage.setItem('username', data.user.username);
            
            AUTH_STATE.isAuthenticated = true;
            AUTH_STATE.token = data.token;
            AUTH_STATE.user = data.user;
            
            // Initialize Socket.IO connection
            initializeSocket(data.user);
            
            console.log('✅ Login successful');
            return { success: true, user: data.user };
        } else {
            console.error('❌ Login failed:', data.error);
            return { success: false, error: data.error };
        }
    } catch (error) {
        console.error('❌ Login error:', error);
        return { success: false, error: 'Login failed. Please try again.' };
    }
}

// Initialize Socket.IO connection
function initializeSocket(user) {
    if (window.socket && window.socket.connected) {
        console.log('✅ Socket.IO already connected');
        return;
    }
    
    console.log('🔗 Initializing Socket.IO connection...');
    
    // Create global socket connection
    window.socket = io();
    
    window.socket.on('connect', () => {
        console.log('✅ Socket.IO connected:', window.socket.id);
        
        // Register user with Socket.IO
        window.socket.emit('register-user', {
            userId: user.id,
            username: user.username
        });
        
        console.log('👤 User registered with Socket.IO');
    });
    
    window.socket.on('disconnect', () => {
        console.log('🔌 Socket.IO disconnected');
    });
    
    window.socket.on('connect_error', (error) => {
        console.error('❌ Socket.IO connection error:', error);
    });
}

// Logout user
function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    
    AUTH_STATE.isAuthenticated = false;
    AUTH_STATE.token = null;
    AUTH_STATE.user = null;
    
    console.log('👋 Logged out');
    
    // Redirect to landing page
    showLandingPage();
}

// Get current user
function getCurrentUser() {
    if (AUTH_STATE.isAuthenticated) {
        return AUTH_STATE.user;
    }
    return null;
}

// Get auth token
function getAuthToken() {
    return AUTH_STATE.token || localStorage.getItem('authToken');
}

// Show landing page
function showLandingPage() {
    // Hide navigation
    const nav = document.getElementById('navigation');
    if (nav) nav.style.display = 'none';
    
    // Hide all pages
    document.querySelectorAll('.page-container').forEach(page => {
        page.classList.remove('active');
    });
    
    // Show landing page
    const landingPage = document.getElementById('landing-page');
    if (landingPage) {
        landingPage.style.display = 'flex';
        landingPage.classList.add('active');
    }
}

// Show main app
function showMainApp() {
    // Add fade-out animation to landing page
    const landingPage = document.getElementById('landing-page');
    if (landingPage) {
        landingPage.style.transition = 'opacity 0.5s ease';
        landingPage.style.opacity = '0';
    }
    
    // Wait for fade-out, then switch pages
    setTimeout(() => {
        // Show navigation
        const nav = document.getElementById('navigation');
        if (nav) nav.style.display = 'flex';
        
        // Hide landing page completely
        if (landingPage) {
            landingPage.classList.remove('active');
            landingPage.style.display = 'none';
            landingPage.style.opacity = '1'; // Reset for next time
        }
        
        // Show default page (home)
        if (typeof showPage === 'function') {
            showPage('home');
        }
    }, 500);
}

// Initialize auth on page load
function initAuth() {
    console.log('🔐 Initializing authentication...');
    
    if (isAuthenticated()) {
        console.log('✅ User already authenticated:', AUTH_STATE.user.username);
        showMainApp();
    } else {
        console.log('⚠️ User not authenticated, showing landing page');
        showLandingPage();
    }
}

// Handle login form submission
async function handleLogin(event) {
    if (event) event.preventDefault();
    
    const usernameInput = document.getElementById('landing-username');
    const emailInput = document.getElementById('landing-email');
    const errorDiv = document.getElementById('landing-error');
    const loginBtn = document.getElementById('landing-login-btn');
    
    const username = usernameInput.value.trim();
    const email = emailInput.value.trim();
    
    console.log('🔐 Login form submitted:', { username, email });
    
    // Clear previous error
    if (errorDiv) {
        errorDiv.textContent = '';
        errorDiv.style.color = '#ff6b6b';
    }
    
    if (!username) {
        console.log('❌ Validation failed: No username');
        if (errorDiv) errorDiv.textContent = 'Please enter a username';
        return;
    }
    
    // Disable button during login
    if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = 'Logging in...';
    }
    
    const result = await login(username, email);
    
    console.log('🔐 Login result:', result);
    
    if (result.success) {
        console.log('✅ Login successful, showing success message');
        
        // Show success message
        if (errorDiv) {
            errorDiv.style.color = '#00ffcc';
            errorDiv.textContent = '✓ Login successful! Welcome to GOODTV';
        }
        
        if (loginBtn) {
            loginBtn.textContent = '✓ Success!';
            loginBtn.style.background = '#00ffcc';
        }
        
        // Wait 1 second then transition to main app
        setTimeout(() => {
            showMainApp();
            
            // Load user's moodboard if function exists
            if (typeof loadMoodboard === 'function') {
                loadMoodboard();
            }
        }, 1000);
    } else {
        console.log('❌ Login failed:', result.error);
        if (errorDiv) {
            errorDiv.style.color = '#ff6b6b';
            errorDiv.textContent = result.error || 'Login failed';
        }
        if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Enter GOODTV';
        }
    }
}

// Export functions
window.AUTH_STATE = AUTH_STATE;
window.isAuthenticated = isAuthenticated;
window.login = login;
window.logout = logout;
window.getCurrentUser = getCurrentUser;
window.getAuthToken = getAuthToken;
window.showLandingPage = showLandingPage;
window.showMainApp = showMainApp;
window.initAuth = initAuth;
window.handleLogin = handleLogin;

console.log('✅ Auth module loaded');
