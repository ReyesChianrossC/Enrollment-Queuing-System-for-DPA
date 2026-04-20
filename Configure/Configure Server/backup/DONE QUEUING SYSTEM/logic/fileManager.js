const fs = require('fs');
const path = require('path');

// Get list of files from uploads directory
function getFilesList(uploadsDir) {
    try {
        const files = fs.readdirSync(uploadsDir);
        return files.map(filename => {
            const filePath = path.join(uploadsDir, filename);
            const stats = fs.statSync(filePath);
            return {
                name: filename,
                size: formatFileSize(stats.size),
                modified: stats.mtime.toLocaleDateString(),
                path: `/uploads/${filename}`
            };
        });
    } catch (error) {
        console.error('Error reading uploads directory:', error);
        return [];
    }
}

// Format file size in human readable format
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Delete a file
function deleteFile(uploadsDir, filename) {
    const filePath = path.join(uploadsDir, filename);
    if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        return true;
    }
    return false;
}

// Check if file exists
function fileExists(uploadsDir, filename) {
    const filePath = path.join(uploadsDir, filename);
    return fs.existsSync(filePath);
}

module.exports = {
    getFilesList,
    formatFileSize,
    deleteFile,
    fileExists
}; 