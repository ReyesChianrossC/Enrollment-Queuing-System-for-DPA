const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database file path
const dbPath = path.join(__dirname, 'database.db');

async function migrateToWasSkippedStatus() {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('Error opening database:', err.message);
                reject(err);
                return;
            }
            
            console.log('Connected to SQLite database for migration');
            
            db.serialize(() => {
                // Check if was_skipped column exists
                db.get("PRAGMA table_info(queue_numbers)", (err, rows) => {
                    if (err) {
                        console.error('Error checking table structure:', err.message);
                        db.close();
                        reject(err);
                        return;
                    }
                    
                    // Get all columns
                    db.all("PRAGMA table_info(queue_numbers)", (err, columns) => {
                        if (err) {
                            console.error('Error getting table columns:', err.message);
                            db.close();
                            reject(err);
                            return;
                        }
                        
                        const hasWasSkippedColumn = columns.some(col => col.name === 'was_skipped');
                        
                        if (hasWasSkippedColumn) {
                            console.log('Found was_skipped column, starting migration...');
                            
                            // Update all records with was_skipped = 1 to status = 'was_skipped'
                            db.run(`UPDATE queue_numbers SET status = 'was_skipped' WHERE was_skipped = 1`, function(err) {
                                if (err) {
                                    console.error('Error updating status to was_skipped:', err.message);
                                    db.close();
                                    reject(err);
                                    return;
                                }
                                
                                console.log(`Updated ${this.changes} records to was_skipped status`);
                                
                                // Now remove the was_skipped column
                                db.run(`ALTER TABLE queue_numbers DROP COLUMN was_skipped`, function(err) {
                                    if (err) {
                                        console.error('Error removing was_skipped column:', err.message);
                                        db.close();
                                        reject(err);
                                        return;
                                    }
                                    
                                    console.log('Successfully removed was_skipped column');
                                    console.log('Migration completed successfully!');
                                    db.close();
                                    resolve();
                                });
                            });
                        } else {
                            console.log('No was_skipped column found, migration not needed');
                            db.close();
                            resolve();
                        }
                    });
                });
            });
        });
    });
}

// Run migration if this file is executed directly
if (require.main === module) {
    migrateToWasSkippedStatus()
        .then(() => {
            console.log('Migration completed successfully!');
            process.exit(0);
        })
        .catch((error) => {
            console.error('Migration failed:', error);
            process.exit(1);
        });
}

module.exports = { migrateToWasSkippedStatus };
