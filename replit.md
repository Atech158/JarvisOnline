# JARVIS AI Assistant

## Overview

JARVIS is a comprehensive web-based AI assistant that replicates Tony Stark's sophisticated AI from Iron Man. The system provides voice-controlled interaction, intelligent responses, weather updates, web search capabilities, command recognition, and user memory. Built with a futuristic UI featuring glowing neon effects, JARVIS delivers an immersive experience with real-time AI responses powered by Google's Gemini AI.

## User Preferences

Preferred communication style: Simple, everyday language.
Recent requests: Make responses smarter to only give asked information in proper way, add account creation system.

## System Architecture

### Frontend Architecture
The application uses a sophisticated client-side JavaScript architecture with vanilla HTML, CSS, and JavaScript. The main application logic is contained in a `JarvisAssistant` class that manages:

- **Speech Recognition**: Web Speech API integration for voice input
- **Text-to-Speech**: Web Speech Synthesis API for voice responses with JARVIS personality
- **Real-time Chat Interface**: Dynamic message display with typing animations
- **Voice Controls**: Microphone activation and status management
- **Command Recognition**: Intelligent parsing of user commands (weather, YouTube, jokes, etc.)
- **User Memory**: Local storage of user names and preferences
- **Weather Integration**: Real-time weather data with location detection
- **Video Call System**: LiveKit video calling overlay system
- **Account Management**: Complete user registration, login, and profile system with local storage
- **Smart Response System**: Optimized AI responses to provide only requested information concisely

The UI features a two-panel layout with voice controls on the left and chat interface on the right, plus overlay systems for video calls, account management, and loading states. The design uses a dark theme with animated cyan/blue glowing effects for an authentic Iron Man aesthetic.

### AI Integration
The system integrates with Google's Gemini AI through the `@google/genai` package for natural language processing and response generation. The architecture supports:

- **Context-aware conversations**: Maintains conversation history for coherent responses
- **Multi-modal input**: Accepts both text and voice commands
- **Real-time response streaming**: Displays AI responses as they are generated

### Search Capabilities
Web search functionality is implemented through Google's Custom Search API, allowing the assistant to:

- **Augment responses with current information**: Searches the web when needed
- **Toggle search results display**: Users can show/hide detailed search results
- **Contextual search integration**: Search results inform AI responses

### Browser-based Architecture
The application runs entirely in the browser with no backend server required, utilizing:

- **Environment variable simulation**: Configuration through window object or process.env
- **Client-side API calls**: Direct integration with external APIs from the frontend
- **Local storage potential**: Ready for implementing conversation persistence

## External Dependencies

### AI Services
- **Google Gemini AI**: Primary conversational AI engine via `@google/genai` package
- **Google Custom Search API**: Web search capabilities for enhanced responses

### Browser APIs
- **Web Speech API**: Speech recognition for voice input
- **Speech Synthesis API**: Text-to-speech for voice responses
- **Fetch API**: HTTP requests to external services

### Third-party Libraries
- **Font Awesome**: Icon library for UI elements
- **Google Auth Library**: Authentication for Google services (dependency of @google/genai)

### Configuration Requirements
- **GEMINI_API_KEY**: API key for Google Gemini AI access (required for AI responses)
- **GOOGLE_SEARCH_API_KEY**: API key for Google Custom Search (enables web search)
- **SEARCH_ENGINE_ID**: Custom search engine identifier (for web search)
- **OPENWEATHER_API_KEY**: API key for weather data (enables weather commands)
- **LIVEKIT_URL**: LiveKit server URL (for video calling)
- **LIVEKIT_API_KEY**: LiveKit API key (for video calling)
- **LIVEKIT_API_SECRET**: LiveKit API secret (for video calling)

### Available Commands
JARVIS recognizes and responds to specific voice/text commands:
- **Weather**: "What's the weather?" or "Weather in [city]"
- **YouTube**: "Open YouTube" - Opens YouTube in new tab
- **Jokes**: "Tell me a joke" - Fetches random jokes
- **Capabilities**: "What can you do?" - Lists all features
- **Video Calls**: "Start a call" - Initiates video call interface
- **Shutdown**: "Shut down" or "Goodbye" - Gracefully shuts down JARVIS

The application runs entirely in the browser with a Node.js backend serving static files and providing configuration endpoints for secure API key management.