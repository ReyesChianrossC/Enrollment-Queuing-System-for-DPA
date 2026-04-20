// Load files when page loads
document.addEventListener('DOMContentLoaded', function() {
    loadFiles();
    setupUploadForm();
});

// Load files from server
async function loadFiles() {
    try {
        const response = await fetch('/api/files');
        const files = await response.json();
        displayFiles(files);
    } catch (error) {
        console.error('Error loading files:', error);
        displayError('Failed to load files');
    }
}

// Display files in the UI
function displayFiles(files) {
    const filesList = document.getElementById('filesList');
    
    if (files.length === 0) {
        filesList.innerHTML = `
            <div class="empty-state">
                <p>No files uploaded yet</p>
                <p>Upload your first file to get started!</p>
            </div>
        `;
        return;
    }
    
    const filesHTML = files.map(file => `
        <div class="file-item">
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-details">Size: ${file.size} | Modified: ${file.modified}</div>
            </div>
            <div class="file-actions">
                <a href="/download/${file.name}" class="btn btn-download">📥 Download</a>
                <button onclick="deleteFile('${file.name}')" class="btn btn-delete">🗑️ Delete</button>
            </div>
        </div>
    `).join('');
    
    filesList.innerHTML = filesHTML;
}

// Setup upload form
function setupUploadForm() {
    const form = document.getElementById('uploadForm');
    form.addEventListener('submit', handleUpload);
}

// Handle file upload
async function handleUpload(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const uploadBtn = event.target.querySelector('.upload-btn');
    const originalText = uploadBtn.textContent;
    
    try {
        uploadBtn.textContent = 'Uploading...';
        uploadBtn.disabled = true;
        
        const response = await fetch('/upload', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Reload files list
            loadFiles();
            // Reset form
            event.target.reset();
        } else {
            alert('Upload failed: ' + result.error);
        }
    } catch (error) {
        console.error('Upload error:', error);
        alert('Upload failed. Please try again.');
    } finally {
        uploadBtn.textContent = originalText;
        uploadBtn.disabled = false;
    }
}

// Delete file
async function deleteFile(filename) {
    if (!confirm('Are you sure you want to delete ' + filename + '?')) {
        return;
    }
    
    try {
        const response = await fetch('/delete/' + filename, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            // Reload files list
            loadFiles();
        } else {
            alert('Error deleting file: ' + result.error);
        }
    } catch (error) {
        console.error('Delete error:', error);
        alert('Error deleting file. Please try again.');
    }
}

// Display error message
function displayError(message) {
    const filesList = document.getElementById('filesList');
    filesList.innerHTML = `
        <div class="empty-state">
            <p>Error: ${message}</p>
            <button onclick="loadFiles()" class="btn btn-download">Retry</button>
        </div>
    `;
}

// Call button click animation
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, setting up call button animation...');
    
    const callButton = document.querySelector('.combined-button-2');
    const numberElements = [
        document.querySelector('.huge-merged-cell'),
        document.querySelector('.huge-merged-cell-2'),
        document.querySelector('.huge-merged-cell-3')
    ];

    console.log('Call button found:', callButton);
    console.log('Number elements found:', numberElements);

    if (callButton) {
        callButton.addEventListener('click', function() {
            console.log('Call button clicked!');
            
            // Sequential animation: 1, then 2, then 3
            numberElements.forEach((element, index) => {
                if (element) {
                    setTimeout(() => {
                        console.log(`Adding animation to number ${index + 1}`);
                        element.classList.add('call-animation');
                        
                        // Add fade-out effect after expansion (0.3s after expansion starts)
                        setTimeout(() => {
                            element.classList.add('fade-out');
                            console.log(`Adding fade-out to number ${index + 1}`);
                        }, 300);
                        
                        // Remove animation class after 0.8 seconds for faster but smooth transition
                        setTimeout(() => {
                            element.classList.remove('call-animation', 'fade-out');
                            console.log(`Removed animation from number ${index + 1}`);
                        }, 800);
                    }, index * 500); // 500ms delay between each number for more noticeable sequence
                }
            });
        });
    } else {
        console.error('Call button not found!');
    }
}); 

// Check if we should restore fullscreen on page load
window.addEventListener('load', function() {
    const urlParams = new URLSearchParams(window.location.search);
    const shouldFullscreen = urlParams.get('fullscreen');
    
    if (shouldFullscreen === 'true') {
        // Simulate F11 key press after 1 second
        setTimeout(() => {
            // Create and dispatch F11 key event
            const f11Event = new KeyboardEvent('keydown', {
                key: 'F11',
                keyCode: 122,
                which: 122,
                bubbles: true,
                cancelable: true
            });
            
            // Dispatch the event on the document
            document.dispatchEvent(f11Event);
        }, 1000); // 1 second delay
    }
});
// Fullscreen navigation functionality
function navigateWithFullscreen(url) {
    // Add fullscreen parameter to URL and navigate
    const separator = url.includes('?') ? '&' : '?';
    const fullscreenUrl = url + separator + 'fullscreen=true';
    window.location.href = fullscreenUrl;
}

