# JARVIS AI Assistant

## Overview

JARVIS is a web-based AI assistant application that provides voice-controlled interaction capabilities. The system features a futuristic user interface inspired by the JARVIS AI from Iron Man, offering both text and voice-based communication with AI models. The application integrates Google's Gemini AI for conversational capabilities and includes web search functionality to provide comprehensive responses.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The application uses a client-side JavaScript architecture with vanilla HTML, CSS, and JavaScript - no frameworks required. The main application logic is contained in a `JarvisAssistant` class that manages:

- **Speech Recognition**: Web Speech API integration for voice input
- **Text-to-Speech**: Web Speech Synthesis API for voice responses  
- **Real-time Chat Interface**: Dynamic message display with typing animations
- **Voice Controls**: Microphone activation and status management

The UI follows a two-panel layout with voice controls on the left and chat interface on the right, featuring a dark theme with cyan/blue accent colors for a futuristic aesthetic.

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
- **GOOGLE_SEARCH_API_KEY**: API key for Google Custom Search
- **SEARCH_ENGINE_ID**: Custom search engine identifier
- **GEMINI_API_KEY**: API key for Google Gemini AI access

The application is designed to be lightweight and self-contained, with all core functionality running in the browser without requiring a backend infrastructure.