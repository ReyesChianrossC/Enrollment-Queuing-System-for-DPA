# Project Backup System

This folder contains tools to create complete backups of your project.

## What Gets Backed Up

The backup system will copy all important project files and folders:

- **Server files**: `server.js`, `package.json`, `package-lock.json`, `README.md`
- **Scripts**: `start-server.bat`
- **Directories**: `public/`, `logic/`, `uploads/`, `utility/`

## What Gets Excluded

- `node_modules/` (can be reinstalled with `npm install`)
- `backup/` folder itself (to avoid infinite recursion)

## How to Create a Backup

### Option 1: Using the Batch File (Windows)
1. Double-click `run-backup.bat`
2. The backup will be created automatically

### Option 2: Using PowerShell (Windows)
1. Right-click `run-backup.ps1`
2. Select "Run with PowerShell"
3. The backup will be created automatically

### Option 3: Using Node.js directly
1. Open a terminal/command prompt
2. Navigate to your project root
3. Run: `node backup/backup.js`

## Backup Structure

Each backup creates a timestamped folder like:
```
backup/
├── backup-2024-01-15T10-30-45/
│   ├── server.js
│   ├── package.json
│   ├── public/
│   ├── logic/
│   ├── uploads/
│   ├── utility/
│   └── backup-info.json
└── backup-2024-01-15T14-22-10/
    └── ...
```

## Backup Info File

Each backup includes a `backup-info.json` file with:
- Timestamp of the backup
- List of backed up items
- Excluded items
- Total file count

## Restoring from Backup

To restore your project from a backup:
1. Copy all files from the backup folder to your project root
2. Run `npm install` to reinstall dependencies
3. Your project should be ready to run

## Automatic Backup Integration

You can also integrate the backup into your server by adding this to your `server.js`:

```javascript
const { createBackup } = require('./backup/backup');

// Create backup before starting server
createBackup();
```

## Tips

- Create backups before making major changes
- Keep multiple backups for different versions
- Consider automating backups on a schedule
- Test restoring from backup occasionally 