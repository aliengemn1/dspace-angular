const express = require('express');
const path = require('path');
const http = require('http');
const https = require('https');
const { URL } = require('url');

const app = express();
const PORT = 5000;
const BROWSER_DIR = path.join(__dirname, 'dist', 'browser');
const API_BASE = 'http://localhost:8080';

// Logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    next();
});

// Manual proxy for /server requests to DSpace API
app.use('/server', (req, res) => {
    const targetUrl = `${API_BASE}/server${req.url}`;
    console.log(`Proxying to: ${targetUrl}`);

    const parsedUrl = new URL(targetUrl);
    const options = {
        hostname: parsedUrl.hostname,
        port: parsedUrl.port || 8080,
        path: parsedUrl.pathname + parsedUrl.search,
        method: req.method,
        headers: {
            ...req.headers,
            host: parsedUrl.host
        }
    };

    // Remove problematic headers
    delete options.headers['host'];
    delete options.headers['connection'];

    const proxyReq = http.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
    });

    proxyReq.on('error', (err) => {
        console.error('Proxy error:', err.message);
        res.status(502).send('Bad Gateway');
    });

    req.pipe(proxyReq, { end: true });
});

// Serve static files from the browser directory
app.use(express.static(BROWSER_DIR, {
    maxAge: '1y',
    etag: false,
    index: false
}));

// Serve index.html for all other routes (Angular SPA routing)
app.get('*', (req, res) => {
    const indexPath = path.join(BROWSER_DIR, 'index.html');
    res.sendFile(indexPath, (err) => {
        if (err) {
            console.error('Error serving index.html:', err);
            res.status(500).send('Internal Server Error');
        }
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).send('Internal Server Error');
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`DSpace Angular running at http://localhost:${PORT}`);
    console.log(`Serving files from: ${BROWSER_DIR}`);
    console.log(`API proxy to: ${API_BASE}/server`);
});
