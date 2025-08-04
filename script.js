class JarvisAssistant {
    constructor() {
        this.isListening = false;
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.searchVisible = false;
        this.currentUtterance = null;
        this.userName = localStorage.getItem('jarvis_user_name') || null;
        this.userId = localStorage.getItem('jarvis_user_id') || this.generateUserId();
        
        // Response caching for faster responses
        this.responseCache = new Map();
        this.cacheExpiry = 5 * 60 * 1000; // 5 minutes
        
        this.initializeElements();
        this.initializeSpeechRecognition();
        this.bindEvents();
        this.initializeVoice();
        this.initializeMemory();
        this.setupAccountSystem();
        
        // API configuration - load asynchronously to avoid blocking UI
        this.loadApiConfiguration().catch(console.error);
    }

    async loadApiConfiguration() {
        // Try to load from server first, then fallback to environment
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 1000);
            
            const response = await fetch('/config', { signal: controller.signal });
            clearTimeout(timeoutId);
            
            if (response.ok) {
                const config = await response.json();
                this.googleSearchApiKey = config.GOOGLE_SEARCH_API_KEY || '';
                this.searchEngineId = config.SEARCH_ENGINE_ID || '';
                this.geminiApiKey = config.GEMINI_API_KEY || '';
                this.openWeatherApiKey = config.OPENWEATHER_API_KEY || '';
                this.liveKitUrl = config.LIVEKIT_URL || '';
                this.liveKitApiKey = config.LIVEKIT_API_KEY || '';
                this.liveKitApiSecret = config.LIVEKIT_API_SECRET || '';
                console.log('JARVIS configuration loaded from server');
            } else {
                this.loadEnvironmentFallback();
            }
        } catch (error) {
            this.loadEnvironmentFallback();
        }
        
        console.log('API Configuration:', {
            hasGoogleSearch: !!this.googleSearchApiKey,
            hasGemini: !!this.geminiApiKey,
            hasWeather: !!this.openWeatherApiKey,
            hasLiveKit: !!this.liveKitUrl
        });
    }

    loadEnvironmentFallback() {
        this.googleSearchApiKey = this.getEnvVar('GOOGLE_SEARCH_API_KEY', '');
        this.searchEngineId = this.getEnvVar('SEARCH_ENGINE_ID', '');
        this.geminiApiKey = this.getEnvVar('GEMINI_API_KEY', '');
        this.openWeatherApiKey = this.getEnvVar('OPENWEATHER_API_KEY', '');
        this.liveKitUrl = this.getEnvVar('LIVEKIT_URL', '');
        this.liveKitApiKey = this.getEnvVar('LIVEKIT_API_KEY', '');
        this.liveKitApiSecret = this.getEnvVar('LIVEKIT_API_SECRET', '');
    }

    generateUserId() {
        const userId = 'user_' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('jarvis_user_id', userId);
        return userId;
    }

    async initializeMemory() {
        if (!this.userName) {
            // Delay asking for name to allow UI to fully load
            setTimeout(async () => {
                await this.askForUserName();
            }, 2000);
        } else {
            this.showWelcomeMessage();
        }
    }

    async askForUserName() {
        const welcomeMessage = "Good day. I am JARVIS, your personal assistant. What should I call you?";
        this.addMessage(welcomeMessage, 'ai');
        this.speakResponse(welcomeMessage);
        
        // Set a flag to capture the next user input as the name
        this.awaitingName = true;
    }

    showWelcomeMessage() {
        const welcomeMessage = `Welcome back, ${this.userName}. JARVIS is online and ready to assist you. How may I help you today?`;
        this.updateWelcomeMessage(welcomeMessage);
    }

    updateWelcomeMessage(message) {
        const welcomeDiv = document.querySelector('.welcome-message .message-content p');
        if (welcomeDiv) {
            welcomeDiv.textContent = message;
        }
    }

    getEnvVar(name, fallback) {
        // Use the global environment variable getter if available
        if (typeof window !== 'undefined' && window.getEnvironmentVariable) {
            return window.getEnvironmentVariable(name, fallback);
        }
        
        // Check if environment variable is available via Replit's environment
        if (typeof window !== 'undefined' && window.process && window.process.env) {
            return window.process.env[name] || fallback;
        }
        
        // Check window object
        return window[name] || fallback;
    }

    initializeElements() {
        this.micButton = document.getElementById('micButton');
        this.voiceStatus = document.getElementById('voiceStatus');
        this.textInput = document.getElementById('textInput');
        this.sendButton = document.getElementById('sendButton');
        this.chatContainer = document.getElementById('chatContainer');
        this.searchResults = document.getElementById('searchResults');
        this.searchContent = document.getElementById('searchContent');
        this.toggleSearchBtn = document.getElementById('toggleSearch');
        this.clearChatBtn = document.getElementById('clearChat');
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.loadingText = document.getElementById('loadingText');
    }

    initializeSpeechRecognition() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = 'en-US';

            this.recognition.onstart = () => {
                this.isListening = true;
                this.updateVoiceStatus('Listening...');
                this.micButton.classList.add('listening');
            };

            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                this.handleUserInput(transcript);
            };

            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                this.updateVoiceStatus('Error occurred. Click to try again.');
                this.isListening = false;
                this.micButton.classList.remove('listening');
            };

            this.recognition.onend = () => {
                this.isListening = false;
                this.micButton.classList.remove('listening');
                this.updateVoiceStatus('Ready to listen');
            };
        } else {
            console.warn('Speech recognition not supported');
            this.updateVoiceStatus('Voice input not supported');
        }
    }

    initializeVoice() {
        // Wait for voices to be loaded
        if (this.synthesis.getVoices().length === 0) {
            this.synthesis.addEventListener('voiceschanged', () => {
                this.setupVoice();
            });
        } else {
            this.setupVoice();
        }
    }

    setupVoice() {
        const voices = this.synthesis.getVoices();
        // Try to find a suitable voice (prefer English, male voices for JARVIS-like experience)
        this.voice = voices.find(voice => 
            voice.lang.startsWith('en') && voice.name.toLowerCase().includes('male')
        ) || voices.find(voice => voice.lang.startsWith('en')) || voices[0];
    }

    bindEvents() {
        this.micButton.addEventListener('click', () => this.toggleSpeechRecognition());
        this.sendButton.addEventListener('click', () => this.handleTextInput());
        this.textInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.handleTextInput();
        });
        this.toggleSearchBtn.addEventListener('click', () => this.toggleSearchResults());
        this.clearChatBtn.addEventListener('click', () => this.clearChat());
        
        // Video call controls
        const closeVideoBtn = document.getElementById('closeVideoCall');
        if (closeVideoBtn) {
            closeVideoBtn.addEventListener('click', () => this.closeVideoCall());
        }
    }

    toggleSpeechRecognition() {
        if (!this.recognition) {
            this.showError('Speech recognition not supported in this browser');
            return;
        }

        if (this.isListening) {
            this.recognition.stop();
        } else {
            try {
                this.recognition.start();
            } catch (error) {
                console.error('Error starting speech recognition:', error);
                this.showError('Could not start voice recognition');
            }
        }
    }

    handleTextInput() {
        const text = this.textInput.value.trim();
        if (text) {
            this.handleUserInput(text);
            this.textInput.value = '';
        }
    }

    async handleUserInput(userMessage) {
        // Handle name input if we're waiting for it
        if (this.awaitingName) {
            this.userName = userMessage.trim();
            localStorage.setItem('jarvis_user_name', this.userName);
            this.awaitingName = false;
            
            const response = `Thank you, ${this.userName}. It's a pleasure to meet you. I am JARVIS, and I'm here to assist you with information, weather updates, web searches, and much more. How may I help you today?`;
            this.addMessage(userMessage, 'user');
            this.addMessage(response, 'ai');
            this.speakResponse(response);
            return;
        }

        this.addMessage(userMessage, 'user');
        
        // Check for specific commands first
        const command = userMessage.toLowerCase().trim();
        
        if (await this.handleSpecialCommands(command, userMessage)) {
            return;
        }

        // Check cache for faster responses
        const cacheKey = this.getCacheKey(userMessage);
        const cachedResponse = this.getFromCache(cacheKey);
        if (cachedResponse) {
            this.addMessage(cachedResponse, 'ai');
            this.speakResponse(cachedResponse);
            return;
        }

        this.showLoading('Thinking...');

        try {
            // Parallel processing: Search and prepare Gemini call simultaneously
            const promises = [];
            
            // Step 1: Search Google for relevant information (if API keys available)
            let searchResults = [];
            if (this.googleSearchApiKey && this.googleSearchApiKey !== 'demo_key') {
                this.updateLoadingText('Searching for information...');
                promises.push(this.searchGoogle(userMessage));
            }

            // Wait for search results (if any) with faster timeout
            if (promises.length > 0) {
                searchResults = await Promise.race([
                    promises[0],
                    new Promise((_, reject) => setTimeout(() => reject(new Error('Search timeout')), 2000))
                ]).catch((error) => {
                    console.warn('Search failed or timed out:', error);
                    return [];
                });
                
                if (this.searchVisible && searchResults.length > 0) {
                    this.displaySearchResults(searchResults);
                }
            }

            // Step 2: Generate response using Gemini with search context
            this.updateLoadingText('Generating response...');
            const response = await this.generateGeminiResponse(userMessage, searchResults);

            // Cache the response for faster future access
            this.saveToCache(cacheKey, response);

            this.hideLoading();
            this.addMessage(response, 'ai');
            this.speakResponse(response);

        } catch (error) {
            console.error('Error processing user input:', error);
            this.hideLoading();
            
            let response;
            if (error.message.includes('Gemini API key')) {
                // Use fallback responses when API key is not available
                response = this.getFallbackResponse(userMessage);
            } else {
                response = 'I apologize, but I encountered an error while processing your request. Please try again.';
            }
            
            this.addMessage(response, 'ai');
            this.speakResponse(response);
        }
    }

    async handleSpecialCommands(command, originalMessage) {
        // Weather commands
        if (command.includes('weather') || command.includes('temperature')) {
            await this.handleWeatherRequest(originalMessage);
            return true;
        }

        // Open YouTube
        if (command.includes('open youtube')) {
            const response = "Opening YouTube for you, sir.";
            this.addMessage(response, 'ai');
            this.speakResponse(response);
            window.open('https://youtube.com', '_blank');
            return true;
        }

        // Tell a joke
        if (command.includes('tell me a joke') || command.includes('joke')) {
            await this.tellJoke();
            return true;
        }

        // What can you do
        if (command.includes('what can you do') || command.includes('capabilities') || command.includes('help')) {
            await this.listCapabilities();
            return true;
        }

        // Shutdown
        if (command.includes('shut down') || command.includes('shutdown') || command.includes('goodbye')) {
            await this.shutdown();
            return true;
        }

        // Start a call
        if (command.includes('start a call') || command.includes('video call')) {
            await this.startVideoCall();
            return true;
        }

        return false;
    }

    async handleWeatherRequest(message) {
        this.showLoading('Getting weather information...');

        try {
            let city = this.extractCityFromMessage(message);
            
            if (!city) {
                // Try to get location from IP with timeout
                city = await Promise.race([
                    this.getCityFromIP(),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('IP location timeout')), 3000))
                ]).catch(() => null);
            }

            if (!city) {
                city = 'New York'; // Default fallback
            }

            const weather = await this.getWeather(city);
            const response = `${weather.temperature}°C in ${weather.city}, ${weather.description}.`;
            
            this.hideLoading();
            this.addMessage(response, 'ai');
            this.speakResponse(response);
        } catch (error) {
            console.error('Weather error:', error);
            this.hideLoading();
            let errorResponse = "I apologize, but I'm having trouble accessing weather information at the moment.";
            
            if (error.message.includes('not configured')) {
                errorResponse = "Sir, I require an OpenWeather API key to access weather information. Please ensure the weather service is properly configured.";
            } else if (error.message.includes('401')) {
                errorResponse = "The weather API key appears to be invalid. Please check your OpenWeather API configuration.";
            }
            
            this.addMessage(errorResponse, 'ai');
            this.speakResponse(errorResponse);
        }
    }

    extractCityFromMessage(message) {
        // Simple city extraction - could be improved with NLP
        const words = message.toLowerCase().split(' ');
        const weatherIndex = words.findIndex(word => word.includes('weather'));
        const inIndex = words.findIndex(word => word === 'in');
        
        if (inIndex > -1 && inIndex < words.length - 1) {
            return words.slice(inIndex + 1).join(' ').replace(/[^\w\s]/gi, '');
        }
        
        return null;
    }

    async getCityFromIP() {
        try {
            const response = await fetch('https://ipapi.co/json/');
            const data = await response.json();
            return data.city;
        } catch (error) {
            console.error('IP location error:', error);
            return null;
        }
    }

    async getWeather(city) {
        if (!this.openWeatherApiKey || this.openWeatherApiKey === 'demo_weather_key' || this.openWeatherApiKey === '') {
            throw new Error('Weather API key not configured');
        }

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

        try {
            const response = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${this.openWeatherApiKey}&units=metric`, {
                signal: controller.signal
            });
            
            clearTimeout(timeoutId);
            
            if (!response.ok) {
                if (response.status === 401) {
                    throw new Error('Weather API key is invalid (401)');
                } else if (response.status === 404) {
                    throw new Error(`City "${city}" not found (404)`);
                } else {
                    throw new Error(`Weather API error: ${response.status}`);
                }
            }

            const data = await response.json();
            
            return {
                city: data.name + (data.sys.country ? `, ${data.sys.country}` : ''),
                temperature: Math.round(data.main.temp),
                description: data.weather[0].description,
                condition: data.weather[0].main,
                humidity: data.main.humidity,
                windSpeed: data.wind ? Math.round(data.wind.speed * 3.6) : 0 // Convert m/s to km/h
            };
        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error('Weather API request timed out');
            }
            throw error;
        }
    }

    async tellJoke() {
        this.showLoading('Finding a joke...');

        try {
            const response = await fetch('https://official-joke-api.appspot.com/random_joke');
            const joke = await response.json();
            
            const jokeResponse = `${joke.setup} ... ${joke.punchline}`;
            
            this.hideLoading();
            this.addMessage(jokeResponse, 'ai');
            this.speakResponse(jokeResponse);
        } catch (error) {
            this.hideLoading();
            const fallbackJoke = "Why don't scientists trust atoms? Because they make up everything!";
            this.addMessage(fallbackJoke, 'ai');
            this.speakResponse(fallbackJoke);
        }
    }

    async listCapabilities() {
        const capabilities = `I am JARVIS, your personal AI assistant. Here's what I can do for you:

• Answer questions using web search and AI analysis
• Provide weather updates for any city
• Open websites like YouTube
• Tell jokes to brighten your day
• Start video calls using LiveKit
• Remember your name and preferences
• Respond to voice commands
• Search the web for current information

Simply speak to me or type your requests. I'm here to assist you, ${this.userName || 'sir'}.`;

        this.addMessage(capabilities, 'ai');
        this.speakResponse("I can help you with web searches, weather updates, opening websites, telling jokes, video calls, and much more. Just ask me anything!");
    }

    async shutdown() {
        const shutdownMessage = `Goodbye, ${this.userName || 'sir'}. JARVIS systems going offline. It was a pleasure assisting you.`;
        this.addMessage(shutdownMessage, 'ai');
        this.speakResponse(shutdownMessage);
        
        setTimeout(() => {
            document.body.style.opacity = '0.3';
            this.micButton.disabled = true;
            this.textInput.disabled = true;
            this.sendButton.disabled = true;
        }, 3000);
    }

    async startVideoCall() {
        if (!this.liveKitUrl) {
            const response = "I apologize, but video calling is not configured at the moment. Please contact your administrator to set up LiveKit integration.";
            this.addMessage(response, 'ai');
            this.speakResponse(response);
            return;
        }

        const response = "Initiating video call connection...";
        this.addMessage(response, 'ai');
        this.speakResponse(response);
        
        // Show video overlay
        const videoOverlay = document.getElementById('videoOverlay');
        if (videoOverlay) {
            videoOverlay.style.display = 'flex';
        }
        
        // TODO: Implement LiveKit video call integration
        // This would require additional LiveKit client-side SDK
        setTimeout(() => {
            const followUp = "Video calling feature is being prepared. Please stand by.";
            this.addMessage(followUp, 'ai');
            this.speakResponse(followUp);
        }, 2000);
    }

    closeVideoCall() {
        const videoOverlay = document.getElementById('videoOverlay');
        if (videoOverlay) {
            videoOverlay.style.display = 'none';
        }
        
        const response = "Video call terminated. How else may I assist you?";
        this.addMessage(response, 'ai');
        this.speakResponse(response);
    }

    async searchGoogle(query) {
        const url = `https://www.googleapis.com/customsearch/v1?key=${this.googleSearchApiKey}&cx=${this.searchEngineId}&q=${encodeURIComponent(query)}&num=5`;
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Google Search API error: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.items) {
                return data.items.map(item => ({
                    title: item.title,
                    snippet: item.snippet,
                    link: item.link
                }));
            } else {
                return [];
            }
        } catch (error) {
            console.error('Google Search error:', error);
            return [];
        }
    }

    async generateGeminiResponse(userMessage, searchResults) {
        // Prepare the reference results in the specified format
        let referenceResults = '';
        if (searchResults.length > 0) {
            referenceResults = '\n\nReference results:\n\n';
            searchResults.forEach(result => {
                referenceResults += `${result.title} — ${result.snippet}\n\n`;
            });
        }

        const prompt = `You are Jarvis, Tony Stark's AI assistant. Be concise and direct - give ONLY the information requested.

CRITICAL: Keep responses under 30 words unless more detail is specifically requested.
- If asked "what's the weather", just say temperature and condition
- If asked a yes/no question, answer yes or no
- If asked for specific info, provide just that info
- Don't explain what you're doing or add commentary
- Occasionally address user as "${this.userName || 'sir'}" but be brief

User: ${userMessage}${referenceResults}

Answer concisely as JARVIS would. No unnecessary words.`;

        try {
            // Using a simulated Gemini API call since we're in browser environment
            // In a real implementation, this would go through a backend proxy
            const response = await this.callGeminiAPI(prompt);
            return response;
        } catch (error) {
            console.error('Gemini API error:', error);
            return "I apologize, but I'm having difficulty accessing my advanced reasoning systems at the moment. Please try again shortly.";
        }
    }

    async callGeminiAPI(prompt) {
        const apiKey = this.geminiApiKey;
        if (!apiKey || apiKey === 'demo_gemini_key' || apiKey === '') {
            console.error('Gemini API key not available:', apiKey);
            throw new Error('Gemini API key not configured');
        }

        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
        
        const requestBody = {
            contents: [{
                parts: [{
                    text: prompt
                }]
            }],
            generationConfig: {
                temperature: 0.7,
                topK: 20,
                topP: 0.8,
                maxOutputTokens: 512, // Further reduced for much faster responses
            },
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout for faster responses

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                throw new Error(`Gemini API error: ${response.status} ${response.statusText}`);
            }

            const data = await response.json();
            
            if (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) {
                return data.candidates[0].content.parts[0].text;
            } else {
                throw new Error('Invalid response format from Gemini API');
            }
        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error('Gemini API request timed out');
            }
            console.error('Gemini API call failed:', error);
            throw error;
        }
    }

    displaySearchResults(results) {
        this.searchContent.innerHTML = '';
        
        if (results.length === 0) {
            this.searchContent.innerHTML = '<p>No search results found.</p>';
            return;
        }

        results.forEach(result => {
            const resultElement = document.createElement('div');
            resultElement.className = 'search-result';
            resultElement.innerHTML = `
                <h4>${this.escapeHtml(result.title)}</h4>
                <p>${this.escapeHtml(result.snippet)}</p>
            `;
            this.searchContent.appendChild(resultElement);
        });
    }

    addMessage(content, type) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}-message`;
        
        const icon = type === 'user' ? 'fas fa-user' : 'fas fa-robot';
        
        messageDiv.innerHTML = `
            <i class="${icon}"></i>
            <div class="message-content">
                <p>${this.escapeHtml(content)}</p>
            </div>
        `;

        this.chatContainer.appendChild(messageDiv);
        
        // Ensure smooth scrolling to the bottom
        setTimeout(() => {
            this.chatContainer.scrollTo({
                top: this.chatContainer.scrollHeight,
                behavior: 'smooth'
            });
        }, 100);
    }

    speakResponse(text) {
        // Stop any current speech
        this.synthesis.cancel();

        if (this.voice) {
            this.currentUtterance = new SpeechSynthesisUtterance(text);
            this.currentUtterance.voice = this.voice;
            this.currentUtterance.rate = 0.9;
            this.currentUtterance.pitch = 1;
            this.currentUtterance.volume = 0.8;

            this.currentUtterance.onstart = () => {
                this.updateVoiceStatus('Speaking...');
            };

            this.currentUtterance.onend = () => {
                this.updateVoiceStatus('Ready to listen');
            };

            this.synthesis.speak(this.currentUtterance);
        }
    }

    toggleSearchResults() {
        this.searchVisible = !this.searchVisible;
        this.searchResults.style.display = this.searchVisible ? 'block' : 'none';
        
        const button = this.toggleSearchBtn;
        const span = button.querySelector('span');
        span.textContent = this.searchVisible ? 'Hide Search Results' : 'Show Search Results';
    }

    clearChat() {
        this.chatContainer.innerHTML = `
            <div class="welcome-message">
                <div class="ai-message">
                    <i class="fas fa-robot"></i>
                    <div class="message-content">
                        <p>Good day, sir. JARVIS is online and ready to assist you. How may I help you today?</p>
                    </div>
                </div>
            </div>
        `;
        this.searchContent.innerHTML = '';
    }

    showLoading(text = 'Processing...') {
        this.loadingText.textContent = text;
        this.loadingOverlay.style.display = 'flex';
    }

    hideLoading() {
        this.loadingOverlay.style.display = 'none';
    }

    updateLoadingText(text) {
        this.loadingText.textContent = text;
    }

    updateVoiceStatus(status) {
        this.voiceStatus.textContent = status;
    }

    showError(message) {
        this.addMessage(`Error: ${message}`, 'ai');
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    setupAccountSystem() {
        this.currentUser = this.loadUserFromStorage();
        this.setupAccountEventListeners();
        this.updateAccountButtonState();
    }

    setupAccountEventListeners() {
        // Account button
        document.getElementById('accountBtn').addEventListener('click', () => {
            this.showAccountOverlay();
        });

        // Close account overlay
        document.getElementById('closeAccount').addEventListener('click', () => {
            this.hideAccountOverlay();
        });

        // Switch between login and register forms
        document.getElementById('showRegister').addEventListener('click', (e) => {
            e.preventDefault();
            this.showRegisterForm();
        });

        document.getElementById('showLogin').addEventListener('click', (e) => {
            e.preventDefault();
            this.showLoginForm();
        });

        // Login form submission
        document.getElementById('loginBtn').addEventListener('click', () => {
            this.handleLogin();
        });

        // Register form submission
        document.getElementById('registerBtn').addEventListener('click', () => {
            this.handleRegister();
        });

        // Logout
        document.getElementById('logoutBtn').addEventListener('click', () => {
            this.handleLogout();
        });

        // Enter key handlers for forms
        const loginInputs = ['loginEmail', 'loginPassword'];
        loginInputs.forEach(id => {
            document.getElementById(id).addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.handleLogin();
            });
        });

        const registerInputs = ['registerName', 'registerEmail', 'registerPassword', 'confirmPassword'];
        registerInputs.forEach(id => {
            document.getElementById(id).addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.handleRegister();
            });
        });
    }

    showAccountOverlay() {
        const overlay = document.getElementById('accountOverlay');
        overlay.style.display = 'flex';
        
        if (this.currentUser) {
            this.showUserProfile();
        } else {
            this.showLoginForm();
        }
    }

    hideAccountOverlay() {
        document.getElementById('accountOverlay').style.display = 'none';
    }

    showLoginForm() {
        document.getElementById('loginForm').style.display = 'block';
        document.getElementById('registerForm').style.display = 'none';
        document.getElementById('userProfile').style.display = 'none';
        document.getElementById('loginEmail').focus();
    }

    showRegisterForm() {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('registerForm').style.display = 'block';
        document.getElementById('userProfile').style.display = 'none';
        document.getElementById('registerName').focus();
    }

    showUserProfile() {
        document.getElementById('loginForm').style.display = 'none';
        document.getElementById('registerForm').style.display = 'none';
        document.getElementById('userProfile').style.display = 'block';
        
        document.getElementById('profileName').textContent = this.currentUser.name;
        document.getElementById('profileEmail').textContent = this.currentUser.email;
        document.getElementById('memberSince').textContent = new Date(this.currentUser.memberSince).toLocaleDateString();
    }

    async handleLogin() {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;

        if (!email || !password) {
            this.showAuthMessage('Please fill in all fields', 'error');
            return;
        }

        if (!this.isValidEmail(email)) {
            this.showAuthMessage('Please enter a valid email address', 'error');
            return;
        }

        // Simulate login (in a real app, this would make an API call)
        const storedUser = this.getStoredUser(email);
        
        if (!storedUser) {
            this.showAuthMessage('Account not found. Please create an account first.', 'error');
            return;
        }

        if (storedUser.password !== this.hashPassword(password)) {
            this.showAuthMessage('Invalid password. Please try again.', 'error');
            return;
        }

        this.currentUser = storedUser;
        this.saveUserToStorage(this.currentUser);
        this.userName = this.currentUser.name;
        localStorage.setItem('jarvis_user_name', this.userName);
        
        this.showAuthMessage('Welcome back, ' + this.currentUser.name + '!', 'success');
        
        setTimeout(() => {
            this.showUserProfile();
            this.updateAccountButtonState();
            
            // JARVIS greeting
            const welcomeMessage = `Welcome back, ${this.currentUser.name}. JARVIS systems fully operational.`;
            this.addMessage(welcomeMessage, 'ai');
            this.speakResponse(welcomeMessage);
        }, 1500);
    }

    async handleRegister() {
        const name = document.getElementById('registerName').value.trim();
        const email = document.getElementById('registerEmail').value.trim();
        const password = document.getElementById('registerPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!name || !email || !password || !confirmPassword) {
            this.showAuthMessage('Please fill in all fields', 'error');
            return;
        }

        if (!this.isValidEmail(email)) {
            this.showAuthMessage('Please enter a valid email address', 'error');
            return;
        }

        if (password.length < 6) {
            this.showAuthMessage('Password must be at least 6 characters long', 'error');
            return;
        }

        if (password !== confirmPassword) {
            this.showAuthMessage('Passwords do not match', 'error');
            return;
        }

        // Check if user already exists
        if (this.getStoredUser(email)) {
            this.showAuthMessage('An account with this email already exists', 'error');
            return;
        }

        // Create new user
        const newUser = {
            id: this.generateUserId(),
            name: name,
            email: email,
            password: this.hashPassword(password),
            memberSince: new Date().toISOString(),
            lastLogin: new Date().toISOString()
        };

        this.saveUserAccount(newUser);
        this.currentUser = newUser;
        this.saveUserToStorage(this.currentUser);
        this.userName = this.currentUser.name;
        localStorage.setItem('jarvis_user_name', this.userName);

        this.showAuthMessage('Account created successfully! Welcome to JARVIS, ' + name + '!', 'success');

        setTimeout(() => {
            this.showUserProfile();
            this.updateAccountButtonState();
            
            // JARVIS greeting for new user
            const welcomeMessage = `Welcome to JARVIS, ${name}. I am your personal AI assistant. How may I assist you today?`;
            this.addMessage(welcomeMessage, 'ai');
            this.speakResponse(welcomeMessage);
        }, 1500);
    }

    handleLogout() {
        this.currentUser = null;
        this.userName = null;
        localStorage.removeItem('jarvis_current_user');
        localStorage.removeItem('jarvis_user_name');
        
        this.showAuthMessage('Logged out successfully', 'success');
        
        setTimeout(() => {
            this.showLoginForm();
            this.updateAccountButtonState();
            
            // JARVIS goodbye
            const logoutMessage = "User session terminated. Thank you for using JARVIS.";
            this.addMessage(logoutMessage, 'ai');
            this.speakResponse(logoutMessage);
        }, 1000);
    }

    loadUserFromStorage() {
        const userData = localStorage.getItem('jarvis_current_user');
        return userData ? JSON.parse(userData) : null;
    }

    saveUserToStorage(user) {
        localStorage.setItem('jarvis_current_user', JSON.stringify(user));
    }

    getStoredUser(email) {
        const users = JSON.parse(localStorage.getItem('jarvis_users') || '{}');
        return users[email] || null;
    }

    saveUserAccount(user) {
        const users = JSON.parse(localStorage.getItem('jarvis_users') || '{}');
        users[user.email] = user;
        localStorage.setItem('jarvis_users', JSON.stringify(users));
    }

    updateAccountButtonState() {
        const accountBtn = document.getElementById('accountBtn');
        const icon = accountBtn.querySelector('i');
        const span = accountBtn.querySelector('span');
        
        if (this.currentUser) {
            icon.className = 'fas fa-user-check';
            span.textContent = this.currentUser.name.split(' ')[0]; // First name only
            accountBtn.style.color = '#00ff88';
        } else {
            icon.className = 'fas fa-user';
            span.textContent = 'Account';
            accountBtn.style.color = '';
        }
    }

    showAuthMessage(message, type) {
        // Create or update message element
        let messageEl = document.querySelector('.auth-message');
        if (!messageEl) {
            messageEl = document.createElement('div');
            messageEl.className = 'auth-message';
            messageEl.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 20px;
                border-radius: 8px;
                color: white;
                font-weight: bold;
                z-index: 10000;
                animation: slideIn 0.3s ease-out;
                max-width: 300px;
            `;
            document.body.appendChild(messageEl);
        }

        messageEl.textContent = message;
        messageEl.style.background = type === 'success' ? 
            'linear-gradient(90deg, #00ff88, #00cc6a)' : 
            'linear-gradient(90deg, #ff4757, #ff3742)';

        // Clear any existing timeout
        if (this.authMessageTimeout) {
            clearTimeout(this.authMessageTimeout);
        }

        // Auto-hide after 3 seconds
        this.authMessageTimeout = setTimeout(() => {
            if (messageEl) {
                messageEl.remove();
            }
        }, 3000);
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    hashPassword(password) {
        // Simple hash function for demo purposes
        // In a real application, use proper cryptographic hashing
        let hash = 0;
        for (let i = 0; i < password.length; i++) {
            const char = password.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        return hash.toString();
    }

    // Response caching methods for faster responses
    getCacheKey(message) {
        return message.toLowerCase().trim().replace(/[^\w\s]/g, '').replace(/\s+/g, '_');
    }

    getFromCache(key) {
        const cached = this.responseCache.get(key);
        if (cached && (Date.now() - cached.timestamp) < this.cacheExpiry) {
            return cached.response;
        }
        if (cached) {
            this.responseCache.delete(key); // Remove expired cache
        }
        return null;
    }

    saveToCache(key, response) {
        // Only cache short responses to avoid memory issues
        if (response.length < 200) {
            this.responseCache.set(key, {
                response: response,
                timestamp: Date.now()
            });
        }
        
        // Clean up old cache entries
        if (this.responseCache.size > 50) {
            const oldestKey = this.responseCache.keys().next().value;
            this.responseCache.delete(oldestKey);
        }
    }

    needsWebSearch(message) {
        // Skip search for simple questions to speed up responses
        const simplePatterns = [
            /^(hi|hello|hey|good morning|good afternoon|good evening)/i,
            /what.*your.*name/i,
            /how.*are.*you/i,
            /thank.*you/i,
            /yes|no|ok|okay/i,
            /tell.*joke/i,
            /what.*can.*you.*do/i
        ];
        
        return !simplePatterns.some(pattern => pattern.test(message));
    }

    getFallbackResponse(message) {
        const msg = message.toLowerCase().trim();
        
        // Greetings
        if (/^(hi|hello|hey|good morning|good afternoon|good evening)/.test(msg)) {
            return "Hello! I'm JARVIS, your AI assistant. How may I help you today?";
        }
        
        // Identity questions
        if (/what.*your.*name/.test(msg) || /who.*are.*you/.test(msg)) {
            return "I am JARVIS, your Just A Rather Very Intelligent System. I'm here to assist you with various tasks.";
        }
        
        // Status questions
        if (/how.*are.*you/.test(msg)) {
            return "All systems are operational, sir. How may I assist you today?";
        }
        
        // Capabilities
        if (/what.*can.*you.*do/.test(msg) || /help/.test(msg)) {
            return "I can help with weather updates, web searches, jokes, voice commands, and general assistance. My advanced AI features require API configuration.";
        }
        
        // Thank you
        if (/thank.*you/.test(msg)) {
            return "You're welcome, sir. Always happy to assist.";
        }
        
        // Default fallback
        return "I'm currently running in limited mode. Please ensure API keys are configured for full functionality, or try basic commands like weather, jokes, or questions about my capabilities.";
    }
}

// Initialize JARVIS when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new JarvisAssistant();
});

// Set up environment variables from Replit secrets
// This simulates access to environment variables in the browser
(function() {
    // This would normally be injected by your build process
    // For Replit, we'll fetch from a config endpoint or inject them here
    
    // Create a simple way to access environment variables in the browser
    window.process = window.process || {};
    window.process.env = window.process.env || {};
    
    // These will be replaced by the actual values from Replit secrets
    // The server would need to inject these, but for client-side only apps,
    // we'll try to access them directly
    
    async function loadConfig() {
        try {
            // Try to fetch config from a potential endpoint
            // For now, we'll use placeholder logic
            console.log('Loading JARVIS configuration...');
        } catch (error) {
            console.log('Using environment variable fallbacks');
        }
    }
    
    loadConfig();
})();
