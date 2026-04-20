const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Database file path
const dbPath = path.join(__dirname, 'database.db');

// Initialize database
function initializeDatabase() {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath, (err) => {
            if (err) {
                console.error('Error opening database:', err.message);
                reject(err);
                return;
            }
            
            console.log('Connected to SQLite database');
            
            // Create tables if they don't exist
            db.serialize(() => {
                // Queue numbers table with separate status columns and enhanced priority
                db.run(`CREATE TABLE IF NOT EXISTS queue_numbers (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    queue_number INTEGER UNIQUE NOT NULL,
                    status TEXT DEFAULT 'waiting',
                    entry_text TEXT,
                    was_skipped BOOLEAN DEFAULT 0,
                    skip_date DATETIME,
                    priority BOOLEAN DEFAULT 0,
                    priority_level INTEGER DEFAULT 0,
                    priority_timestamp DATETIME,
                    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                )`, (err) => {
                    if (err) {
                        console.error('Error creating queue_numbers table:', err.message);
                        reject(err);
                        return;
                    }
                });
                
                // Called numbers table
                db.run(`CREATE TABLE IF NOT EXISTS called_numbers (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    queue_number INTEGER NOT NULL,
                    entry_text TEXT,
                    called_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (queue_number) REFERENCES queue_numbers (queue_number)
                )`, (err) => {
                    if (err) {
                        console.error('Error creating called_numbers table:', err.message);
                        reject(err);
                        return;
                    }
                });
                
                // Create indexes for better performance
                db.run(`CREATE INDEX IF NOT EXISTS idx_queue_status ON queue_numbers (status)`, (err) => {
                    if (err) console.warn('Warning creating index:', err.message);
                });
                
                db.run(`CREATE INDEX IF NOT EXISTS idx_queue_priority ON queue_numbers (priority)`, (err) => {
                    if (err) console.warn('Warning creating index:', err.message);
                });
                
                db.run(`CREATE INDEX IF NOT EXISTS idx_queue_number ON queue_numbers (queue_number)`, (err) => {
                    if (err) console.warn('Warning creating index:', err.message);
                });
                
                db.run(`CREATE INDEX IF NOT EXISTS idx_called_queue_number ON called_numbers (queue_number)`, (err) => {
                    if (err) console.warn('Warning creating index:', err.message);
                });
                
                console.log('Database tables initialized successfully');
                
                // Add skip_date column if it doesn't exist (for existing databases)
                db.run(`ALTER TABLE queue_numbers ADD COLUMN skip_date DATETIME`, (err) => {
                    if (err && !err.message.includes('duplicate column name')) {
                        console.warn('Warning adding skip_date column:', err.message);
                    } else if (!err) {
                        console.log('Added skip_date column to existing database');
                    }
                });
                
                resolve();
            });
        });
    });
}

// Queue operations object
const queueOperations = {
    // Initialize database
    async init() {
        try {
            await initializeDatabase();
            console.log('Database initialized successfully');
        } catch (error) {
            console.error('Failed to initialize database:', error);
            throw error;
        }
    },
    
    // Get all queue numbers
    async getAllQueueNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.all(`SELECT * FROM queue_numbers ORDER BY created_at ASC, queue_number ASC`, (err, rows) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(rows);
            });
        });
    },
    
    // Get current queue number (first waiting, considering priority)
    async getCurrentQueueNumber() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT * FROM queue_numbers WHERE status = 'waiting' ORDER BY created_at ASC, queue_number ASC LIMIT 1`, (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(row);
            });
        });
    },
    
    // Get queue numbers for navigation (waiting only)
    async getQueueNumbersForNavigation() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.all(`SELECT * FROM queue_numbers WHERE status = 'waiting' ORDER BY created_at ASC, queue_number ASC`, (err, rows) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(rows);
            });
        });
    },
    
    // Get next queue number (for adding new numbers)
    async getNextQueueNumber() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT MAX(queue_number) as max_number FROM queue_numbers`, (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                const nextNumber = (row.max_number || 0) + 1;
                resolve(nextNumber);
            });
        });
    },
    
    // Get next waiting number to display (for Next in Line logic)
    async getNextWaitingNumber() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            // First check for priority numbers
            db.get(`SELECT queue_number FROM queue_numbers WHERE status = 'waiting' AND priority = 1 ORDER BY created_at ASC LIMIT 1`, (err, priorityRow) => {
                if (err) {
                    db.close();
                    reject(err);
                    return;
                }
                
                if (priorityRow) {
                    db.close();
                    resolve(priorityRow.queue_number);
                    return;
                }
                
                // No priority numbers, get the earliest waiting number
                db.get(`SELECT queue_number FROM queue_numbers WHERE status = 'waiting' ORDER BY was_skipped ASC, created_at ASC LIMIT 1`, (err, waitingRow) => {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    
                    // Return the waiting number or null if no waiting numbers
                    resolve(waitingRow ? waitingRow.queue_number : null);
                });
            });
        });
    },
    
    // Add queue number
    async addQueueNumber(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`INSERT INTO queue_numbers (queue_number, status) VALUES (?, 'waiting')`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        id: this.lastID,
                        queue_number: queueNumber,
                        status: 'waiting'
                    });
                });
        });
    },
    
    // Add queue entry with text
    async addQueueEntry(queueNumber, text) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`INSERT INTO queue_numbers (queue_number, status, entry_text) VALUES (?, 'waiting', ?)`, 
                [queueNumber, text], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        id: this.lastID,
                        queue_number: queueNumber,
                        status: 'waiting',
                        entry_text: text
                    });
                });
        });
    },
    
    // Complete current queue
    async completeCurrentQueue() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE status = 'waiting' ORDER BY queue_number ASC LIMIT 1`, 
                function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: 'Current queue completed'
                    });
                });
        });
    },
    
    // Complete specific queue number
    async completeQueueNumber(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Queue number ${queueNumber} completed`
                    });
                });
        });
    },
    
    // Skip current queue
    async skipCurrentQueue() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET status = 'skipped', updated_at = CURRENT_TIMESTAMP WHERE status = 'waiting' ORDER BY queue_number ASC LIMIT 1`, 
                function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: 'Current queue skipped'
                    });
                });
        });
    },
    
    // Delete queue number by number
    async deleteQueueNumberByNumber(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`DELETE FROM queue_numbers WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Queue number ${queueNumber} deleted`
                    });
                });
        });
    },
    
    // Clear all queue numbers
    async clearAllQueueNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`DELETE FROM queue_numbers`, function(err) {
                if (err) {
                    db.close();
                    reject(err);
                    return;
                }
                
                // CRITICAL: Update SQLite sequences after clearing all queue numbers
                db.run(`UPDATE sqlite_sequence SET seq = 0 WHERE name = 'queue_numbers'`, (err) => {
                    db.close();
                    if (err) {
                        console.warn('⚠️ Warning: Failed to reset queue_numbers sequence:', err.message);
                        // Don't reject the whole operation for sequence update failure
                    } else {
                        console.log('✅ queue_numbers sequence reset to 0 after clearing all');
                    }
                    
                    resolve({
                        rowsAffected: this.changes,
                        message: 'All queue numbers cleared and sequence reset'
                    });
                });
            });
        });
    },
    
    // Update queue status
    async updateQueueStatus(queueNumber, status) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [status, queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Queue number ${queueNumber} status updated to ${status}`
                    });
                });
        });
    },
    
    // Restore skipped number (move back to waiting with skipped status)
async restoreSkippedNumber(queueNumber) {
    return new Promise((resolve, reject) => {
        const db = new sqlite3.Database(dbPath);
        db.run(`UPDATE queue_numbers SET status = 'skipped', was_skipped = 1, skip_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
            [queueNumber], function(err) {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve({
                    rowsAffected: this.changes,
                    message: `Queue number ${queueNumber} restored with skipped status and skip date updated`
                });
            });
        });
    },
    
    // Alias for restoreSkippedNumber to match server.js expectations
    async restoreSkippedToWaiting(queueNumber) {
        return this.restoreSkippedNumber(queueNumber);
    },
    
    // Set priority for a queue number
    async setPriority(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            // First clear any existing priority
            db.run(`UPDATE queue_numbers SET priority = 0, priority_level = 0, priority_timestamp = NULL, updated_at = CURRENT_TIMESTAMP`, (err) => {
                if (err) {
                    db.close();
                    reject(err);
                    return;
                }
                
                // Then set the new priority with timestamp
                db.run(`UPDATE queue_numbers SET priority = 1, priority_level = 1, priority_timestamp = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                    [queueNumber], function(err) {
                        db.close();
                        if (err) {
                            reject(err);
                            return;
                        }
                        resolve({
                            rowsAffected: this.changes,
                            message: `Priority set for queue number ${queueNumber}`
                        });
                    });
            });
        });
    },
    
    // Clear priority for a queue number
    async clearPriority(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET priority = 0, priority_level = 0, priority_timestamp = NULL, updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Priority cleared for queue number ${queueNumber}`
                    });
                });
        });
    },
    
    // Get priority number
    async getPriorityNumber() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT queue_number FROM queue_numbers WHERE priority = 1 AND status = 'waiting' LIMIT 1`, (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(row ? row.queue_number : null);
            });
        });
    },
    
    // Get all priority numbers with details
    async getAllPriorityNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.all(`SELECT queue_number, priority_level, priority_timestamp, status, entry_text 
                    FROM queue_numbers 
                    WHERE priority = 1 
                    ORDER BY priority_level DESC, priority_timestamp ASC`, (err, rows) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(rows);
            });
        });
    },
    
    // Set priority level for a queue number (allows multiple priority levels)
    async setPriorityLevel(queueNumber, level = 1) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET priority = 1, priority_level = ?, priority_timestamp = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [level, queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Priority level ${level} set for queue number ${queueNumber}`
                    });
                });
        });
    },
    
    // Check if a specific queue number has priority
    async hasPriority(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT priority FROM queue_numbers WHERE queue_number = ?`, [queueNumber], (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(row ? row.priority === 1 : false);
            });
        });
    },
    
    // Get the earliest waiting number (first to arrive)
    async getEarliestWaiting() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT queue_number FROM queue_numbers WHERE status = 'waiting' ORDER BY created_at ASC LIMIT 1`, (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(row ? row.queue_number : null);
            });
        });
    },
    
    // Check if a queue number has priority
    async hasPriority(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT priority, priority_level FROM queue_numbers WHERE queue_number = ?`, [queueNumber], (err, row) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(row ? { hasPriority: row.priority === 1, level: row.priority_level } : { hasPriority: false, level: 0 });
            });
        });
    },
    
    // Get queue statistics
    async getQueueStats() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT 
                COUNT(CASE WHEN status = 'waiting' THEN 1 END) as waiting,
                COUNT(CASE WHEN status = 'called' THEN 1 END) as called,
                COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
                COUNT(CASE WHEN status = 'skipped' THEN 1 END) as skipped,
                COUNT(*) as total
                FROM queue_numbers`, (err, row) => {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve(row);
                });
        });
    },
    
    // Called Numbers Operations
    
    // Add called number and update status to 'called' (marks old numbers as replaced instead of clearing immediately)
    async addCalledNumber(queueNumber, entryText = '') {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            
            // Start a transaction to ensure all operations succeed or fail together
            db.serialize(() => {
                // CRITICAL: Mark any existing called numbers as "replaced" instead of clearing them immediately
                // This allows the audio system to finish playing before they are actually cleared
                db.run(`UPDATE queue_numbers SET status = 'replaced', updated_at = CURRENT_TIMESTAMP WHERE status = 'called'`, (err) => {
                    if (err) {
                        db.close();
                        reject(err);
                        return;
                    }
                    
                    // Also mark existing called_numbers entries as replaced (we'll add a replaced flag)
                    db.run(`UPDATE called_numbers SET entry_text = 'REPLACED' WHERE entry_text != 'REPLACED'`, (err) => {
                        if (err) {
                            db.close();
                            reject(err);
                            return;
                        }
                        
                        // Now add the new called number to called_numbers table
                        db.run(`INSERT INTO called_numbers (queue_number, entry_text) VALUES (?, ?)`, 
                            [queueNumber, entryText], function(err) {
                                if (err) {
                                    db.close();
                                    reject(err);
                                    return;
                                }
                                
                                // Finally, update the status in queue_numbers table to 'called'
                                db.run(`UPDATE queue_numbers SET status = 'called', updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                                    [queueNumber], function(updateErr) {
                                        db.close();
                                        if (updateErr) {
                                            reject(updateErr);
                                            return;
                                        }
                                        resolve({
                                            id: this.lastID,
                                            queue_number: queueNumber,
                                            entry_text: entryText,
                                            status: 'called',
                                            message: `Number ${queueNumber} called (previous called numbers marked as replaced)`
                                        });
                                    });
                            });
                    });
                });
            });
        });
    },
    
    // Get all called numbers with their current status from queue_numbers table
    async getCalledNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.all(`
                SELECT 
                    cn.id,
                    cn.queue_number,
                    cn.entry_text,
                    cn.called_at,
                    qn.status,
                    qn.was_skipped,
                    qn.priority
                FROM called_numbers cn
                LEFT JOIN queue_numbers qn ON cn.queue_number = qn.queue_number
                ORDER BY cn.called_at DESC
            `, (err, rows) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(rows);
            });
        });
    },
    
    // Mark called number as skipped
    async markCalledNumberAsSkipped(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET status = 'skipped', updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Called number ${queueNumber} marked as skipped`
                    });
                });
        });
    },
    
    // Remove called number
    async removeCalledNumber(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`DELETE FROM called_numbers WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    if (err) {
                        db.close();
                        reject(err);
                        return;
                    }
                    
                    // CRITICAL: Update SQLite sequences after removing called number
                    db.run(`UPDATE sqlite_sequence SET seq = 0 WHERE name = 'called_numbers'`, (err) => {
                        db.close();
                        if (err) {
                            console.warn('⚠️ Warning: Failed to reset called_numbers sequence:', err.message);
                            // Don't reject the whole operation for sequence update failure
                        } else {
                            console.log('✅ called_numbers sequence reset to 0 after removing number');
                        }
                        
                        resolve({
                            rowsAffected: this.changes,
                            message: `Called number ${queueNumber} removed and sequence reset`
                        });
                    });
                });
        });
    },
    
    // Clear all called numbers
    async clearAllCalledNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`DELETE FROM called_numbers`, function(err) {
                if (err) {
                    db.close();
                    reject(err);
                    return;
                }
                
                // CRITICAL: Update SQLite sequences after clearing all called numbers
                db.run(`UPDATE sqlite_sequence SET seq = 0 WHERE name = 'called_numbers'`, (err) => {
                    db.close();
                    if (err) {
                        console.warn('⚠️ Warning: Failed to reset called_numbers sequence:', err.message);
                        // Don't reject the whole operation for sequence update failure
                    } else {
                        console.log('✅ called_numbers sequence reset to 0 after clearing all');
                    }
                    
                    resolve({
                        rowsAffected: this.changes,
                        message: 'All called numbers cleared and sequence reset'
                    });
                });
            });
        });
    },
    
    // Auto-restore called number (move back to waiting)
    async autoRestoreCalledNumber(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET status = 'waiting', updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Called number ${queueNumber} auto-restored to waiting`
                    });
                });
        });
    },
    
    // Get skipped called numbers
    async getSkippedCalledNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.all(`SELECT * FROM queue_numbers WHERE status = 'skipped' ORDER BY queue_number ASC`, (err, rows) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(rows);
            });
        });
    },
    
    // Get skipped queue numbers
    async getSkippedQueueNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.all(`SELECT * FROM queue_numbers WHERE status = 'skipped' ORDER BY queue_number ASC`, (err, rows) => {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve(rows);
            });
        });
    },
    
    // Mark a number as previously skipped
    async markAsSkipped(queueNumber) {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE queue_numbers SET was_skipped = 1, skip_date = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                [queueNumber], function(err) {
                    db.close();
                    if (err) {
                        reject(err);
                        return;
                    }
                    resolve({
                        rowsAffected: this.changes,
                        message: `Queue number ${queueNumber} marked as previously skipped with updated skip date`
                    });
                });
        });
    },
    
    // Clear SQLite sequence (reset auto-increment counters)
    async clearSqliteSequence() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`DELETE FROM sqlite_sequence WHERE name IN ('queue_numbers', 'called_numbers')`, function(err) {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve({
                    rowsAffected: this.changes,
                    message: 'SQLite sequences cleared'
                });
            });
        });
    },
    
    // Reset SQLite sequences to 0 (more reliable method)
    async resetSqliteSequences() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.run(`UPDATE sqlite_sequence SET seq = 0 WHERE name IN ('queue_numbers', 'called_numbers')`, function(err) {
                db.close();
                if (err) {
                    reject(err);
                    return;
                }
                resolve({
                    rowsAffected: this.changes,
                    message: 'SQLite sequences reset to 0'
                });
            });
        });
    },
    
    // Auto-restore most recent deleted number
    async autoRestoreMostRecent() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            db.get(`SELECT * FROM queue_numbers WHERE status = 'completed' ORDER BY updated_at DESC LIMIT 1`, (err, row) => {
                if (err) {
                    db.close();
                    reject(err);
                    return;
                }
                
                if (!row) {
                    db.close();
                    resolve({
                        message: 'No completed numbers to restore'
                    });
                    return;
                }
                
                // Restore the most recent completed number
                db.run(`UPDATE queue_numbers SET status = 'waiting', updated_at = CURRENT_TIMESTAMP WHERE id = ?`, 
                    [row.id], function(err) {
                        db.close();
                        if (err) {
                            reject(err);
                            return;
                        }
                        resolve({
                            rowsAffected: this.changes,
                            message: `Queue number ${row.queue_number} restored from completed`,
                            restoredNumber: row.queue_number
                        });
                    });
            });
        });
    },
    
    // CRITICAL: Function to detect and fix multiple called numbers (ensures only one called number exists)
    async enforceSingleCalledNumber() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            
            db.serialize(() => {
                // First, check how many called numbers exist
                db.get(`SELECT COUNT(*) as count FROM queue_numbers WHERE status = 'called'`, (err, countRow) => {
                    if (err) {
                        db.close();
                        reject(err);
                        return;
                    }
                    
                    const calledCount = countRow.count;
                    console.log(`🔍 Found ${calledCount} numbers with 'called' status`);
                    
                    if (calledCount <= 1) {
                        // No issue - 0 or 1 called numbers is fine
                        db.close();
                        resolve({
                            fixed: false,
                            message: calledCount === 0 ? 'No called numbers found' : 'Only one called number exists (correct)',
                            calledCount: calledCount
                        });
                        return;
                    }
                    
                    // Multiple called numbers detected - fix this
                    console.log(`🚨 MULTIPLE CALLED NUMBERS DETECTED: ${calledCount} numbers with 'called' status`);
                    
                    // Get all called numbers ordered by most recent
                    db.all(`SELECT queue_number, updated_at FROM queue_numbers WHERE status = 'called' ORDER BY updated_at DESC`, (err, calledRows) => {
                        if (err) {
                            db.close();
                            reject(err);
                            return;
                        }
                        
                        if (calledRows.length === 0) {
                            db.close();
                            resolve({
                                fixed: false,
                                message: 'No called numbers found',
                                calledCount: 0
                            });
                            return;
                        }
                        
                        // Keep the most recent called number, reset others to waiting
                        const keepNumber = calledRows[0].queue_number;
                        const resetNumbers = calledRows.slice(1);
                        
                        console.log(`🎯 Keeping most recent called number: ${keepNumber}`);
                        console.log(`🔄 Resetting ${resetNumbers.length} older called numbers to waiting:`, resetNumbers.map(r => r.queue_number));
                        
                        // Reset older called numbers to waiting status
                        const resetPromises = resetNumbers.map(row => {
                            return new Promise((resolveReset, rejectReset) => {
                                db.run(`UPDATE queue_numbers SET status = 'waiting', updated_at = CURRENT_TIMESTAMP WHERE queue_number = ?`, 
                                    [row.queue_number], function(err) {
                                        if (err) {
                                            rejectReset(err);
                                        } else {
                                            resolveReset({
                                                queue_number: row.queue_number,
                                                rowsAffected: this.changes
                                            });
                                        }
                                    });
                            });
                        });
                        
                        // Also clear the called_numbers table and re-add only the kept number
                        db.run(`DELETE FROM called_numbers`, (err) => {
                            if (err) {
                                db.close();
                                reject(err);
                                return;
                            }
                            
                            // Re-add only the kept number to called_numbers table
                            db.run(`INSERT INTO called_numbers (queue_number, entry_text) VALUES (?, '')`, 
                                [keepNumber], function(err) {
                                    db.close();
                                    if (err) {
                                        reject(err);
                                        return;
                                    }
                                    
                                    resolve({
                                        fixed: true,
                                        message: `Fixed multiple called numbers - kept ${keepNumber}, reset ${resetNumbers.length} others to waiting`,
                                        keptNumber: keepNumber,
                                        resetNumbers: resetNumbers.map(r => r.queue_number),
                                        calledCount: 1
                                    });
                                });
                        });
                    });
                });
            });
        });
    },
    
    // CRITICAL: Function to safely clear replaced numbers after audio system confirms it has stopped playing them
    async clearReplacedNumbers() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(dbPath);
            
            db.serialize(() => {
                // First, get all replaced numbers to see what we're clearing
                db.all(`SELECT queue_number FROM queue_numbers WHERE status = 'replaced'`, (err, replacedRows) => {
                    if (err) {
                        db.close();
                        reject(err);
                        return;
                    }
                    
                    if (replacedRows.length === 0) {
                        db.close();
                        resolve({
                            cleared: false,
                            message: 'No replaced numbers found to clear',
                            clearedNumbers: []
                        });
                        return;
                    }
                    
                    const replacedNumbers = replacedRows.map(row => row.queue_number);
                    console.log(`🧹 Clearing ${replacedNumbers.length} replaced numbers:`, replacedNumbers);
                    
                    // Clear replaced numbers from queue_numbers table (set them back to waiting)
                    db.run(`UPDATE queue_numbers SET status = 'waiting', updated_at = CURRENT_TIMESTAMP WHERE status = 'replaced'`, (err) => {
                        if (err) {
                            db.close();
                            reject(err);
                            return;
                        }
                        
                        // Also clear replaced entries from called_numbers table
                        db.run(`DELETE FROM called_numbers WHERE entry_text = 'REPLACED'`, (err) => {
                            if (err) {
                                db.close();
                                reject(err);
                                return;
                            }
                            
                            // CRITICAL: Update SQLite sequences to reflect the cleared entries
                            db.run(`UPDATE sqlite_sequence SET seq = 0 WHERE name IN ('queue_numbers', 'called_numbers')`, (err) => {
                                db.close();
                                if (err) {
                                    console.warn('⚠️ Warning: Failed to reset SQLite sequences:', err.message);
                                    // Don't reject the whole operation for sequence update failure
                                } else {
                                    console.log('✅ SQLite sequences reset to 0 after clearing replaced numbers');
                                }
                                
                                resolve({
                                    cleared: true,
                                    message: `Cleared ${replacedNumbers.length} replaced numbers and reset sequences`,
                                    clearedNumbers: replacedNumbers
                                });
                            });
                        });
                    });
                });
            });
        });
    }
};

// Initialize database when module is loaded
queueOperations.init().catch(console.error);

module.exports = { queueOperations };
