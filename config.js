// Configuration script to inject environment variables into the browser
// This loads configuration from the server's /config endpoint

(function() {
    // Create process.env simulation for browser environment
    if (typeof window !== 'undefined') {
        window.process = window.process || {};
        window.process.env = window.process.env || {};
        
        // Load configuration from server
        async function loadServerConfig() {
            try {
                const response = await fetch('/config');
                if (response.ok) {
                    const config = await response.json();
                    Object.assign(window.process.env, config);
                    console.log('JARVIS configuration loaded from server');
                } else {
                    console.warn('Could not load server configuration');
                }
            } catch (error) {
                console.warn('Failed to fetch server configuration:', error);
            }
        }
        
        // Load configuration immediately
        loadServerConfig();
    }
})();

// Function to get environment variables with proper fallbacks
function getEnvironmentVariable(name, fallback = null) {
    // Try multiple sources for environment variables
    if (typeof process !== 'undefined' && process.env && process.env[name]) {
        return process.env[name];
    }
    
    if (typeof window !== 'undefined') {
        if (window.process && window.process.env && window.process.env[name]) {
            return window.process.env[name];
        }
        
        if (window[name]) {
            return window[name];
        }
    }
    
    return fallback;
}

// Export for use in other scripts
if (typeof window !== 'undefined') {
    window.getEnvironmentVariable = getEnvironmentVariable;
}