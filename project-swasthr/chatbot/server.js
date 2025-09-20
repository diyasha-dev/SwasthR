const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const path = require('path');
const os = require('os');
const fs = require('fs');

// Load environment variables
dotenv.config();

const app = express();
const DEFAULT_PORT = process.env.PORT || 3000;

// Validate API key
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('❌ CRITICAL: No GEMINI_API_KEY found in environment variables');
  console.log('💡 Please check your .env file exists and contains: GEMINI_API_KEY=your_actual_key_here');
} else if (apiKey === 'your_actual_gemini_api_key_here') {
  console.error('❌ ERROR: You need to replace "your_actual_gemini_api_key_here" with your real API key');
} else {
  console.log('✅ API key found in environment variables');
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files from current directory

// Check if index.html exists
const indexPath = path.join(__dirname, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('❌ ERROR: index.html file not found in', __dirname);
  console.log('💡 Please make sure your index.html file is in the same directory as server.js');
} else {
  console.log('✅ index.html file found');
}

// Initialize Gemini AI
let genAI = null;
let aiStatus = 'NOT_CONFIGURED';

if (apiKey && apiKey !== 'your_actual_gemini_api_key_here') {
  try {
    genAI = new GoogleGenerativeAI(apiKey);
    aiStatus = 'CONNECTED';
    console.log('✅ Gemini AI initialized successfully');
  } catch (error) {
    aiStatus = 'ERROR';
    console.error('❌ Error initializing Gemini AI:', error.message);
  }
} else {
  console.log('⚠️  Gemini AI not initialized due to missing API key');
}

// Serve the HTML file for the root route
app.get('/', (req, res) => {
  console.log('Serving index.html');
  res.sendFile(path.join(__dirname, 'index.html'));
});

// API status endpoint
app.get('/api/status', (req, res) => {
  res.json({ 
    status: aiStatus,
    hasApiKey: !!apiKey,
    apiKeyValid: !!(apiKey && apiKey !== 'your_actual_gemini_api_key_here'),
    indexHtmlExists: fs.existsSync(indexPath)
  });
});

// Test endpoint
app.get('/api/test', async (req, res) => {
  try {
    if (aiStatus !== 'CONNECTED') {
      return res.status(500).json({ 
        error: 'AI service not configured. Please check your API key.' 
      });
    }

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent("Hello");
    const response = await result.response;
    
    res.json({ 
      success: true, 
      response: response.text() 
    });
  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to process your request',
      details: error.message 
    });
  }
});

// Chat endpoint
app.post('/api/chat', async (req, res) => {
  try {
    if (aiStatus !== 'CONNECTED') {
      return res.status(500).json({ 
        error: 'AI service not configured. Please check your API key.' 
      });
    }

    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
    const result = await model.generateContent(message);
    const response = await result.response;
    
    res.json({ response: response.text() });
  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ 
      error: 'Failed to process your request',
      details: error.message 
    });
  }
});

// Handle 404 errors
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Endpoint not found',
    availableEndpoints: [
      'GET  /',
      'GET  /api/status',
      'GET  /api/test',
      'POST /api/chat'
    ]
  });
});

// Start server
function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`\n🚀 Server running on port ${port}`);
    console.log(`📍 Local: http://localhost:${port}`);
    console.log(`🔧 API Status: ${aiStatus}`);
    console.log(`📄 index.html: ${fs.existsSync(indexPath) ? 'Found' : 'Missing'}`);
    
    // Display network URLs
    const interfaces = os.networkInterfaces();
    Object.keys(interfaces).forEach((ifname) => {
      interfaces[ifname].forEach((iface) => {
        if ('IPv4' === iface.family && !iface.internal) {
          console.log(`🌐 Network: http://${iface.address}:${port}`);
        }
      });
    });
    
    console.log('\n💡 Debug endpoints:');
    console.log(`   - Status: http://localhost:${port}/api/status`);
    console.log(`   - API Test: http://localhost:${port}/api/test`);
  });
  
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} busy, trying ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer(DEFAULT_PORT);