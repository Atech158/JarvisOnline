class JarvisAssistant {
    constructor() {
        this.isListening = false;
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.searchVisible = false;
        this.currentUtterance = null;
        
        this.initializeElements();
        this.initializeSpeechRecognition();
        this.bindEvents();
        this.initializeVoice();
        
        // API configuration - load after a short delay to allow config to load
        setTimeout(() => {
            this.loadApiConfiguration();
        }, 1000);
    }

    loadApiConfiguration() {
        this.googleSearchApiKey = this.getEnvVar('GOOGLE_SEARCH_API_KEY', 'demo_key');
        this.searchEngineId = this.getEnvVar('SEARCH_ENGINE_ID', 'demo_cx');
        this.geminiApiKey = this.getEnvVar('GEMINI_API_KEY', 'demo_gemini_key');
        
        console.log('API Configuration:', {
            hasGoogleSearch: this.googleSearchApiKey !== 'demo_key',
            hasGemini: this.geminiApiKey !== 'demo_gemini_key'
        });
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
        this.addMessage(userMessage, 'user');
        this.showLoading('Thinking...');

        try {
            // Step 1: Try to search Google for relevant information (if API keys available)
            let searchResults = [];
            if (this.googleSearchApiKey && this.googleSearchApiKey !== 'demo_key') {
                this.updateLoadingText('Searching for information...');
                searchResults = await this.searchGoogle(userMessage);
                
                if (this.searchVisible) {
                    this.displaySearchResults(searchResults);
                }
            }

            // Step 2: Generate response using Gemini with search context
            this.updateLoadingText('Generating response...');
            const response = await this.generateGeminiResponse(userMessage, searchResults);

            this.hideLoading();
            this.addMessage(response, 'ai');
            this.speakResponse(response);

        } catch (error) {
            console.error('Error processing user input:', error);
            this.hideLoading();
            let errorMessage = 'I apologize, but I encountered an error while processing your request.';
            
            if (error.message.includes('Gemini API key')) {
                errorMessage = 'Sir, I need a Gemini API key to access my advanced reasoning systems. Please configure the API key to enable my full capabilities.';
            }
            
            this.addMessage(errorMessage, 'ai');
            this.speakResponse(errorMessage);
        }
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
        // Prepare the context from search results
        let searchContext = '';
        if (searchResults.length > 0) {
            searchContext = '\n\nRelevant search results:\n';
            searchResults.forEach((result, index) => {
                searchContext += `${index + 1}. ${result.title}\n${result.snippet}\n\n`;
            });
        }

        const prompt = `You are JARVIS, Tony Stark's AI assistant. Respond in character as a sophisticated, helpful, and slightly witty AI assistant. 

User question: ${userMessage}${searchContext}

Based on the search results above (if any), provide a comprehensive and accurate response. If no search results are available, use your general knowledge. Keep your response conversational but informative, and maintain JARVIS's characteristic personality.`;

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
        if (!apiKey || apiKey === 'demo_gemini_key') {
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
                topK: 1,
                topP: 1,
                maxOutputTokens: 2048,
            },
        };

        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody)
            });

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
        this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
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
