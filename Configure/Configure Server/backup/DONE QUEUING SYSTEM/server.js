const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getFilesList, formatFileSize } = require('./logic/fileManager');
const { queueOperations } = require('./database/queue.js');

const app = express();
const PORT = 3000;
const os = require('os');

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, uploadsDir);
    },
    filename: function (req, file, cb) {
        cb(null, file.originalname);
    }
});

const upload = multer({ storage: storage });

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(uploadsDir));
app.use('/utility', express.static(path.join(__dirname, 'utility')));
app.use(express.static('public'));

// Routes
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Dynamic videos listing for client playlist
app.get('/api/videos', (req, res) => {
    try {
        const videosDir = path.join(__dirname, 'utility', 'videos');
        if (!fs.existsSync(videosDir)) {
            return res.json([]);
        }
        const files = fs.readdirSync(videosDir, { withFileTypes: true });
        const allowedExtensions = new Set(['.mp4', '.webm', '.ogg', '.m4v']);
        const list = files
            .filter((dirent) => dirent.isFile())
            .map((dirent) => dirent.name)
            .filter((name) => allowedExtensions.has(path.extname(name).toLowerCase()))
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
            .map((name) => ({
                filename: name,
                url: `/utility/videos/${encodeURIComponent(name)}`
            }));
        res.json(list);
    } catch (error) {
        res.status(500).json({ error: 'Failed to list videos' });
    }
});

// Remove a video from utility/videos
app.delete('/api/videos/:filename', (req, res) => {
    try {
        const raw = req.params.filename || '';
        const filename = path.basename(decodeURIComponent(raw));
        const ext = path.extname(filename).toLowerCase();
        const allowedExtensions = new Set(['.mp4', '.webm', '.ogg', '.m4v']);
        if (!allowedExtensions.has(ext)) {
            return res.status(400).json({ error: 'Unsupported file type' });
        }
        const videosDir = path.join(__dirname, 'utility', 'videos');
        const filePath = path.join(videosDir, filename);
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ error: 'File not found' });
        }
        fs.unlinkSync(filePath);
        res.json({ success: true, message: 'Video removed', filename });
    } catch (error) {
        res.status(500).json({ error: 'Failed to remove video' });
    }
});

app.post('/upload', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }
    res.json({ success: true, message: 'File uploaded successfully' });
});

app.get('/api/files', (req, res) => {
    try {
        const files = getFilesList(uploadsDir);
        res.json(files);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get files list' });
    }
});

app.get('/download/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(uploadsDir, filename);
    
    if (fs.existsSync(filePath)) {
        res.download(filePath);
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// Queue Management API Endpoints
app.get('/api/queue', async (req, res) => {
    try {
        const queueNumbers = await queueOperations.getAllQueueNumbers();
        res.json(queueNumbers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get queue numbers' });
    }
});

app.get('/api/queue/current', async (req, res) => {
    try {
        const currentQueue = await queueOperations.getCurrentQueueNumber();
        res.json(currentQueue);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get current queue number' });
    }
});

app.get('/api/queue/stats', async (req, res) => {
    try {
        const stats = await queueOperations.getQueueStats();
        res.json(stats);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get queue statistics' });
    }
});

app.get('/api/queue/numbers', async (req, res) => {
    try {
        const queueNumbers = await queueOperations.getAllQueueNumbers();
        res.json(queueNumbers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get queue numbers' });
    }
});

app.get('/api/queue/first', async (req, res) => {
    try {
        const queueNumbers = await queueOperations.getQueueNumbersForNavigation();
        const firstEntry = queueNumbers.length > 0 ? queueNumbers[0] : null;
        res.json(firstEntry);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get first queue entry' });
    }
});

app.get('/api/queue/entry/:position', async (req, res) => {
    try {
        const position = parseInt(req.params.position);
        const queueNumbers = await queueOperations.getQueueNumbersForNavigation();
        const entry = queueNumbers.length >= position ? queueNumbers[position - 1] : null;
        res.json(entry);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get queue entry' });
    }
});

app.post('/api/queue/add', async (req, res) => {
    try {
        const nextNumber = await queueOperations.getNextQueueNumber();
        const result = await queueOperations.addQueueNumber(nextNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to add queue number' });
    }
});

app.post('/api/queue/entry', async (req, res) => {
    try {
        const { text } = req.body;
        if (!text || text.trim() === '') {
            return res.status(400).json({ error: 'Text entry is required' });
        }
        
        const nextNumber = await queueOperations.getNextQueueNumber();
        const result = await queueOperations.addQueueEntry(nextNumber, text.trim());
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to add queue entry' });
    }
});

app.post('/api/queue/complete', async (req, res) => {
    try {
        const result = await queueOperations.completeCurrentQueue();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to complete current queue' });
    }
});

app.post('/api/queue/complete/:queueNumber', async (req, res) => {
    try {
        const { queueNumber } = req.params;
        const result = await queueOperations.completeQueueNumber(parseInt(queueNumber));
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to complete queue number' });
    }
});

app.post('/api/queue/skip', async (req, res) => {
    try {
        const result = await queueOperations.skipCurrentQueue();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to skip current queue' });
    }
});

app.delete('/api/queue/delete/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.deleteQueueNumberByNumber(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to delete queue number' });
    }
});

// Clear all queue numbers
app.delete('/api/queue/clear-all', async (req, res) => {
    try {
        const result = await queueOperations.clearAllQueueNumbers();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear all queue numbers' });
    }
});

app.put('/api/queue/status/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const { status } = req.body;
        
        if (!['waiting', 'skipped', 'completed', 'called'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status. Must be waiting, skipped, completed, or called' });
        }
        
        const result = await queueOperations.updateQueueStatus(queueNumber, status);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update queue status' });
    }
});

// Track ongoing operations to prevent race conditions
const ongoingOperations = new Map();

// Cleanup old operations every 5 minutes to prevent memory leaks
setInterval(() => {
    const now = Date.now();
    const timeout = 5 * 60 * 1000; // 5 minutes
    
    for (const [queueNumber, timestamp] of ongoingOperations.entries()) {
        if (now - timestamp > timeout) {
            ongoingOperations.delete(queueNumber);
            console.log(`Cleaned up stale operation for queue number ${queueNumber}`);
        }
    }
}, 5 * 60 * 1000); // Run every 5 minutes

// New endpoint: Restore skipped number to waiting queue (mark as previously skipped)
app.post('/api/queue/restore-skipped/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        
        // Check if this number is already being processed
        if (ongoingOperations.has(queueNumber)) {
            return res.status(429).json({ 
                error: 'Operation already in progress for this number',
                message: 'Please wait for the current operation to complete'
            });
        }
        
        // Mark this number as being processed
        ongoingOperations.set(queueNumber, Date.now());
        
        // Set a timeout to automatically release the operation after 10 seconds
        const timeoutId = setTimeout(() => {
            if (ongoingOperations.has(queueNumber)) {
                ongoingOperations.delete(queueNumber);
                console.log(`Auto-released operation for queue number ${queueNumber} due to timeout`);
            }
        }, 10000); // 10 seconds
        
        try {
            const result = await queueOperations.restoreSkippedToWaiting(queueNumber);
            clearTimeout(timeoutId); // Clear timeout since operation completed
            res.json(result);
        } finally {
            // Remove from ongoing operations after completion
            ongoingOperations.delete(queueNumber);
        }
    } catch (error) {
        // Remove from ongoing operations on error
        const queueNumber = parseInt(req.params.queueNumber);
        ongoingOperations.delete(queueNumber);
        res.status(500).json({ error: 'Failed to restore skipped number to waiting queue' });
    }
});

// Called Numbers API Endpoints
app.post('/api/called/add', async (req, res) => {
    try {
        const { queueNumber, entryText } = req.body;
        if (!queueNumber) {
            return res.status(400).json({ error: 'Queue number is required' });
        }
        
        const result = await queueOperations.addCalledNumber(queueNumber, entryText || '');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to add called number' });
    }
});

app.get('/api/called/numbers', async (req, res) => {
    try {
        const calledNumbers = await queueOperations.getCalledNumbers();
        res.json(calledNumbers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get called numbers' });
    }
});

app.put('/api/called/skip/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.markCalledNumberAsSkipped(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to mark called number as skipped' });
    }
});

app.delete('/api/called/remove/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        
        // Check if this number is already being processed
        if (ongoingOperations.has(queueNumber)) {
            return res.status(429).json({ 
                error: 'Operation already in progress for this number',
                message: 'Please wait for the current operation to complete'
            });
        }
        
        // Mark this number as being processed
        ongoingOperations.set(queueNumber, Date.now());
        
        // Set a timeout to automatically release the operation after 10 seconds
        const timeoutId = setTimeout(() => {
            if (ongoingOperations.has(queueNumber)) {
                ongoingOperations.delete(queueNumber);
                console.log(`Auto-released operation for queue number ${queueNumber} due to timeout`);
            }
        }, 10000); // 10 seconds
        
        try {
            const result = await queueOperations.removeCalledNumber(queueNumber);
            clearTimeout(timeoutId); // Clear timeout since operation completed
            res.json(result);
        } finally {
            // Remove from ongoing operations after completion
            ongoingOperations.delete(queueNumber);
        }
    } catch (error) {
        // Remove from ongoing operations on error
        const queueNumber = parseInt(req.params.queueNumber);
        ongoingOperations.delete(queueNumber);
        res.status(500).json({ error: 'Failed to remove called number' });
    }
});

// Clear all called numbers
app.delete('/api/called/clear-all', async (req, res) => {
    try {
        const result = await queueOperations.clearAllCalledNumbers();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear all called numbers' });
    }
});

// Clear SQLite sequence (reset auto-increment counters)
app.delete('/api/database/clear-sequence', async (req, res) => {
    try {
        const result = await queueOperations.clearSqliteSequence();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear SQLite sequence' });
    }
});

// Reset SQLite sequences to 0 (more reliable method)
app.delete('/api/database/reset-sequences', async (req, res) => {
    try {
        const result = await queueOperations.resetSqliteSequences();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to reset SQLite sequences' });
    }
});

// New endpoint: Automatically restore the most recently deleted number
app.post('/api/called/auto-restore', async (req, res) => {
    try {
        const result = await queueOperations.autoRestoreMostRecent();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to auto-restore called number', details: error.message });
    }
});

app.get('/api/called/skipped', async (req, res) => {
    try {
        const skippedNumbers = await queueOperations.getSkippedCalledNumbers();
        res.json(skippedNumbers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get skipped called numbers' });
    }
});

// Get skipped queue numbers
app.get('/api/queue/skipped', async (req, res) => {
    try {
        const skippedNumbers = await queueOperations.getSkippedQueueNumbers();
        res.json(skippedNumbers);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get skipped queue numbers' });
    }
});

// Test endpoint to verify database operations
app.get('/api/queue/test', async (req, res) => {
    try {
        const stats = await queueOperations.getQueueStats();
        res.json({ 
            message: 'Database connection working',
            stats: stats,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ error: 'Database test failed', details: error.message });
    }
});

// Priority API Endpoints
app.post('/api/queue/priority/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.setPriority(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to set priority number' });
    }
});

app.delete('/api/queue/priority/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.clearPriority(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear priority number' });
    }
});

app.get('/api/queue/priority', async (req, res) => {
    try {
        const priorityNumber = await queueOperations.getPriorityNumber();
        res.json({ priorityNumber: priorityNumber });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get priority number' });
    }
});

app.get('/api/queue/check-priority/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const hasPriority = await queueOperations.hasPriority(queueNumber);
        res.json({ hasPriority: hasPriority });
    } catch (error) {
        res.status(500).json({ error: 'Failed to check priority status' });
    }
});

app.get('/api/queue/earliest-waiting', async (req, res) => {
    try {
        const earliestWaiting = await queueOperations.getEarliestWaiting();
        res.json({ earliestWaiting: earliestWaiting });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get earliest waiting number' });
    }
});

app.get('/api/queue/next', async (req, res) => {
    try {
        const nextNumber = await queueOperations.getNextWaitingNumber();
        res.json({ nextNumber: nextNumber });
    } catch (error) {
        res.status(500).json({ error: 'Failed to get next waiting number' });
    }
});

app.post('/api/queue/skip/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        
        // First update the status to 'skipped' and mark as was_skipped
        const statusResult = await queueOperations.updateQueueStatus(queueNumber, 'skipped');
        
        // Mark this number as previously skipped in the database
        const markSkippedResult = await queueOperations.markAsSkipped(queueNumber);
        
        // Then remove from called_numbers table
        const removeResult = await queueOperations.removeCalledNumber(queueNumber);
        
        res.json({
            ...statusResult,
            markSkippedResult: markSkippedResult,
            removeResult: removeResult,
            message: `Queue number ${queueNumber} skipped and removed from called numbers`
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to skip queue number' });
    }
});

app.post('/api/queue/call/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        
        // First update the status to 'called'
        const statusResult = await queueOperations.updateQueueStatus(queueNumber, 'called');
        
        // Then add to called_numbers table
        const calledResult = await queueOperations.addCalledNumber(queueNumber, '');
        
        res.json({
            ...statusResult,
            calledNumber: calledResult,
            message: `Queue number ${queueNumber} called and added to called numbers`
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to call queue number' });
    }
});

// Server info endpoint for network discovery
app.get('/api/server/info', (req, res) => {
    const localIP = getLocalIPAddress();
    res.json({
        serverName: 'File Sharing Server',
        version: '1.0.0',
        port: PORT,
        localAccess: `http://localhost:${PORT}`,
        networkAccess: `http://${localIP}:${PORT}`,
        localIP: localIP,
        timestamp: new Date().toISOString()
    });
});

// File management routes (placed after queue routes to avoid conflicts)
app.delete('/delete/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(uploadsDir, filename);
    
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        res.json({ success: true, message: 'File deleted successfully' });
    } else {
        res.status(404).json({ error: 'File not found' });
    }
});

// Function to get local IP address
function getLocalIPAddress() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const interface of interfaces[name]) {
            // Skip internal (i.e. 127.0.0.1) and non-IPv4 addresses
            if (interface.family === 'IPv4' && !interface.internal) {
                return interface.address;
            }
        }
    }
    return 'localhost';
}

// Start server
const server = app.listen(PORT, '0.0.0.0', async () => {
    const localIP = getLocalIPAddress();
    console.log(`🚀 File sharing server is running!`);
    console.log(`📍 Local access: http://localhost:${PORT}`);
    console.log(`🌐 Network access: http://${localIP}:${PORT}`);
    console.log(`📁 Files are stored in: ${uploadsDir}`);
    console.log(`💡 Upload files by visiting the web interface`);
    console.log(`🔗 Share the network URL with other devices on your WLAN`);
    
    // Migration removed: using only 'skipped' status
});

// Graceful shutdown endpoint
app.post('/api/shutdown', (req, res) => {
    try {
        res.json({ message: 'Server is shutting down' });
        // Give the response a moment to flush before closing
        setTimeout(() => {
            server.close(() => {
                console.log('HTTP server closed. Exiting process...');
                process.exit(0);
            });
        }, 100);
    } catch (error) {
        res.status(500).json({ error: 'Failed to shutdown server' });
    }
});