# File Sharing Server

A simple and beautiful file sharing server built with Node.js and Express. Upload, download, and manage files through a modern web interface.

## Features

- 📤 **File Upload**: Drag and drop or select files to upload
- 📥 **File Download**: Download files with a single click
- 🗑️ **File Management**: Delete files you no longer need
- 📱 **Responsive Design**: Works on desktop and mobile devices
- 🎨 **Modern UI**: Beautiful gradient design with smooth animations
- 🔒 **Local Storage**: Files are stored locally on your machine
- 🌐 **WLAN Access**: Share files across your wireless network

## Prerequisites

- Node.js (version 14 or higher)
- npm (comes with Node.js)

## Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

   Or for development with auto-restart:
   ```bash
   npm run dev
   ```

3. **Access the web interface:**
   Open your browser and go to: `http://localhost:3000`

## 🌐 WLAN (Wireless Network) Access

### Quick Start for WLAN
1. **Start the WLAN server:**
   ```bash
   npm run simple
   ```
   
   Or use the provided scripts:
   - **Windows:** Double-click `start-wlan-server.bat`
   - **PowerShell:** Run `start-wlan-server.ps1`

2. **Look for the network URL in the console output:**
   ```
   🌐 Network access: http://192.168.1.100:3000
   ```

3. **Share this URL with other devices on your WLAN**

### Network Discovery
Run the network discovery tool to see available network interfaces:
```bash
npm run network
```

### Accessing from Other Devices
- **Mobile devices:** Connect to the same WiFi and open the network URL
- **Other computers:** Connect to the same WiFi and open the network URL
- **Example:** `http://192.168.1.100:3000`

### WLAN Features
- **Multi-interface support:** Works on all available network interfaces
- **Automatic IP detection:** Shows both local and network access URLs
- **Server info endpoint:** `/api/server/info` for network discovery
- **Health check:** `/api/health` for monitoring

For detailed WLAN setup instructions, see [WLAN_SETUP.md](WLAN_SETUP.md).

## Usage

### Starting the Server

You can start the server manually using any of these methods:

```bash
# Standard server (localhost only)
npm start

# WLAN-enabled server (accessible from network)
npm run simple

# Development server with auto-restart
npm run dev

# Network discovery tool
npm run network

# Using node directly
node server.js
node server-simple.js

# Using provided scripts
start-wlan-server.bat    # Windows batch file
start-wlan-server.ps1    # PowerShell script
```

### Using the Web Interface

1. **Upload Files:**
   - Click "Choose File" or drag and drop files
   - Click "Upload File" to upload

2. **Download Files:**
   - Click the "Download" button next to any file

3. **Delete Files:**
   - Click the "Delete" button next to any file
   - Confirm the deletion

### File Storage

- All uploaded files are stored in the `uploads/` directory
- The directory is created automatically when the server starts
- Files retain their original names

## Configuration

You can modify the server configuration by editing `server.js`:

- **Port**: Change `const PORT = 3000;` to use a different port
- **Upload Directory**: Change `const uploadsDir = path.join(__dirname, 'uploads');` to use a different storage location

## Security Notes

⚠️ **Important**: This server is designed for local use only. For production use, consider:

- Adding authentication
- Implementing file size limits
- Adding file type restrictions
- Using HTTPS
- Implementing rate limiting

## Troubleshooting

### Port Already in Use
If you get an error that port 3000 is already in use:
1. Change the port in `server.js`
2. Or stop the process using port 3000

### Permission Errors
If you get permission errors when uploading files:
1. Make sure the `uploads/` directory is writable
2. Run the server with appropriate permissions

### File Not Found
If files don't appear after upload:
1. Check that the `uploads/` directory exists
2. Verify file permissions
3. Check the server console for error messages

## Dependencies

- **express**: Web framework for Node.js
- **multer**: Middleware for handling multipart/form-data (file uploads)
- **path**: Node.js path module (built-in)
- **fs**: Node.js file system module (built-in)

## License

MIT License - feel free to use this project for personal or commercial purposes. 