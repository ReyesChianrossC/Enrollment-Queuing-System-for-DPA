const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getFilesList, formatFileSize } = require('./logic/fileManager');
const { queueOperations } = require('./database/queue.js');

const app = express();
const PORT = 3000;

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
        const { queueNumber } = req.body;
        
        if (queueNumber) {
            // If queue number is provided, use it directly
            const result = await queueOperations.addQueueEntry(queueNumber, '');
            res.json(result);
        } else {
            // Fallback to old behavior (auto-generate next number)
            const nextNumber = await queueOperations.getNextQueueNumber();
            const result = await queueOperations.addQueueNumber(nextNumber);
            res.json(result);
        }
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

app.put('/api/queue/status/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const { status } = req.body;
        
        if (!['waiting', 'skipped', 'completed'].includes(status)) {
            return res.status(400).json({ error: 'Invalid status. Must be waiting, skipped, or completed' });
        }
        
        const result = await queueOperations.updateQueueStatus(queueNumber, status);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to update queue status' });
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

// New endpoint: Reset the is_skipped flag for a called number
app.put('/api/called/reset-skip/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.resetCalledNumberSkipFlag(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to reset called number skip flag' });
    }
});

app.delete('/api/called/remove/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.removeCalledNumber(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to remove called number' });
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

// New endpoint: Skip the current number and add it back to queue
app.post('/api/called/skip-current', async (req, res) => {
    try {
        const result = await queueOperations.skipCurrentNumber();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to skip current number', details: error.message });
    }
});

// BINGO GRID STATE API ENDPOINTS - Independent from queue system

// Add number to bingo grid (lights up the cell)
app.post('/api/bingo/add', async (req, res) => {
    try {
        const { queueNumber, entryText } = req.body;
        if (!queueNumber) {
            return res.status(400).json({ error: 'Queue number is required' });
        }
        
        const result = await queueOperations.addToBingoGrid(queueNumber, entryText || '');
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to add to bingo grid', details: error.message });
    }
});

// Remove number from bingo grid (turns off the cell)
app.delete('/api/bingo/remove/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const result = await queueOperations.removeFromBingoGrid(queueNumber);
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to remove from bingo grid', details: error.message });
    }
});

// Get all lit numbers from bingo grid
app.get('/api/bingo/state', async (req, res) => {
    try {
        const bingoState = await queueOperations.getBingoGridState();
        res.json(bingoState);
    } catch (error) {
        res.status(500).json({ error: 'Failed to get bingo grid state', details: error.message });
    }
});

// Check if specific number is lit on bingo grid
app.get('/api/bingo/check/:queueNumber', async (req, res) => {
    try {
        const queueNumber = parseInt(req.params.queueNumber);
        const isLit = await queueOperations.isNumberLitOnBingoGrid(queueNumber);
        res.json({ queueNumber, isLit });
    } catch (error) {
        res.status(500).json({ error: 'Failed to check bingo grid state', details: error.message });
    }
});

// Clear all bingo grid state
app.delete('/api/bingo/clear', async (req, res) => {
    try {
        const result = await queueOperations.clearBingoGrid();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear bingo grid', details: error.message });
    }
});

// Clear all data from all tables
app.delete('/api/clear-all', async (req, res) => {
    try {
        const result = await queueOperations.clearAllData();
        res.json(result);
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear all data', details: error.message });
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

// Start server
app.listen(PORT, () => {
    console.log(`🚀 File sharing server is running on http://localhost:${PORT}`);
    console.log(`📁 Files are stored in: ${uploadsDir}`);
    console.log(`💡 Upload files by visiting the web interface`);
}); 