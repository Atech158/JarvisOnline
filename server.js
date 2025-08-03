// Simple Node.js server to serve the static files and provide configuration
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const port = process.env.PORT || 5000;

// MIME types for different file extensions
const mimeTypes = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.svg': 'image/svg+xml',
    '.json': 'application/json'
};

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;

    // CORS headers for API requests
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }

    // Configuration endpoint
    if (pathname === '/config') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        const config = {
            GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
            GOOGLE_SEARCH_API_KEY: process.env.GOOGLE_SEARCH_API_KEY || '',
            SEARCH_ENGINE_ID: process.env.SEARCH_ENGINE_ID || '',
            OPENWEATHER_API_KEY: process.env.OPENWEATHER_API_KEY || '',
            LIVEKIT_URL: process.env.LIVEKIT_URL || '',
            LIVEKIT_API_KEY: process.env.LIVEKIT_API_KEY || '',
            LIVEKIT_API_SECRET: process.env.LIVEKIT_API_SECRET || ''
        };
        console.log('Config requested - Weather key present:', !!process.env.OPENWEATHER_API_KEY);
        res.end(JSON.stringify(config));
        return;
    }

    // Serve static files
    let filePath = pathname === '/' ? 'index.html' : pathname.substring(1);
    
    // Security check - prevent directory traversal
    if (filePath.includes('..')) {
        res.writeHead(400);
        res.end('Bad Request');
        return;
    }

    const fullPath = path.join(__dirname, filePath);
    
    fs.readFile(fullPath, (err, data) => {
        if (err) {
            res.writeHead(404);
            res.end('Not Found');
            return;
        }

        const ext = path.extname(filePath);
        const contentType = mimeTypes[ext] || 'text/plain';
        
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

server.listen(port, '0.0.0.0', () => {
    console.log(`JARVIS server running on port ${port}`);
    console.log(`Available on http://0.0.0.0:${port}`);
});