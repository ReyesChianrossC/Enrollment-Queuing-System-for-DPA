const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Get current timestamp for backup folder name
const now = new Date();
const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
const backupFolderName = `backup-${timestamp}`;
const backupPath = path.join(__dirname, backupFolderName);

// Directories and files to backup (excluding node_modules and backup folder itself)
const itemsToBackup = [
    'server.js',
    'package.json',
    'package-lock.json',
    'README.md',
    'start-server.bat',
    'public',
    'logic',
    'uploads',
    'utility',
    'database'
];

// Directories to exclude from backup
const excludeDirs = ['node_modules', 'backup'];

function copyDirectory(src, dest) {
    if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest, { recursive: true });
    }

    const items = fs.readdirSync(src);
    
    for (const item of items) {
        const srcPath = path.join(src, item);
        const destPath = path.join(dest, item);
        
        // Skip excluded directories
        if (excludeDirs.includes(item)) {
            console.log(`Skipping excluded directory: ${item}`);
            continue;
        }
        
        const stat = fs.statSync(srcPath);
        
        if (stat.isDirectory()) {
            copyDirectory(srcPath, destPath);
        } else {
            fs.copyFileSync(srcPath, destPath);
            console.log(`Copied: ${srcPath} -> ${destPath}`);
        }
    }
}

function createBackup() {
    try {
        console.log('Starting backup process...');
        console.log(`Backup folder: ${backupPath}`);
        
        // Create backup directory
        if (!fs.existsSync(backupPath)) {
            fs.mkdirSync(backupPath, { recursive: true });
        }
        
        const projectRoot = path.dirname(__dirname);
        
        // Copy each item
        for (const item of itemsToBackup) {
            const srcPath = path.join(projectRoot, item);
            const destPath = path.join(backupPath, item);
            
            if (fs.existsSync(srcPath)) {
                const stat = fs.statSync(srcPath);
                
                if (stat.isDirectory()) {
                    copyDirectory(srcPath, destPath);
                } else {
                    fs.copyFileSync(srcPath, destPath);
                    console.log(`Copied: ${srcPath} -> ${destPath}`);
                }
            } else {
                console.log(`Warning: ${srcPath} does not exist, skipping...`);
            }
        }
        
        // Create backup info file
        const backupInfo = {
            timestamp: now.toISOString(),
            backupFolder: backupFolderName,
            itemsBackedUp: itemsToBackup,
            excludedItems: excludeDirs,
            totalFiles: countFiles(backupPath),
            databaseIncluded: true,
            note: "Database files (SQLite) are now included in backups"
        };
        
        fs.writeFileSync(
            path.join(backupPath, 'backup-info.json'),
            JSON.stringify(backupInfo, null, 2)
        );
        
        console.log('\n✅ Backup completed successfully!');
        console.log(`📁 Backup location: ${backupPath}`);
        console.log(`📊 Total files backed up: ${backupInfo.totalFiles}`);
        console.log(`🗄️  Database files included: Yes (SQLite database + queue operations)`);
        
    } catch (error) {
        console.error('❌ Backup failed:', error.message);
        process.exit(1);
    }
}

function countFiles(dir) {
    let count = 0;
    const items = fs.readdirSync(dir);
    
    for (const item of items) {
        const itemPath = path.join(dir, item);
        const stat = fs.statSync(itemPath);
        
        if (stat.isDirectory()) {
            count += countFiles(itemPath);
        } else {
            count++;
        }
    }
    
    return count;
}

// Run backup if this script is executed directly
if (require.main === module) {
    createBackup();
}

module.exports = { createBackup }; 