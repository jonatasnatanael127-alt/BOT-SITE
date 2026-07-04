
const fs = require('fs');
const path = require('path');

const tempDbPath = path.join(__dirname, '../DataBaseJson/tempConfigs.json');
let tempDbCache = null;

function loadTempDb() {
    if (tempDbCache !== null) {
        return tempDbCache;
    }
    
    if (fs.existsSync(tempDbPath)) {
        try {
            tempDbCache = JSON.parse(fs.readFileSync(tempDbPath, 'utf8'));
            return tempDbCache;
        } catch (error) {
            return {};
        }
    }
    return {};
}

function saveTempDb(data) {
    const dir = path.dirname(tempDbPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    tempDbCache = data;
    fs.writeFileSync(tempDbPath, JSON.stringify(data));
}

function setUserConfig(userId, functionName, config) {
    const db = loadTempDb();
    if (!db[userId]) {
        db[userId] = {};
    }
    db[userId][functionName] = {
        config,
        timestamp: Date.now()
    };
    saveTempDb(db);
}

function getUserConfig(userId, functionName) {
    const db = loadTempDb();
    return db[userId]?.[functionName]?.config || null;
}

function deleteUserConfig(userId, functionName) {
    const db = loadTempDb();
    if (db[userId]?.[functionName]) {
        delete db[userId][functionName];
        if (Object.keys(db[userId]).length === 0) {
            delete db[userId];
        }
        saveTempDb(db);
    }
}

function deleteAllUserConfigs(userId) {
    const db = loadTempDb();
    if (db[userId]) {
        delete db[userId];
        saveTempDb(db);
    }
}

function cleanExpiredConfigs(maxAge = 86400000) {
    const db = loadTempDb();
    const now = Date.now();
    let modified = false;

    for (const userId in db) {
        for (const functionName in db[userId]) {
            const timestamp = db[userId][functionName].timestamp;
            if (now - timestamp > maxAge) {
                delete db[userId][functionName];
                modified = true;
            }
        }
        if (Object.keys(db[userId]).length === 0) {
            delete db[userId];
        }
    }

    if (modified) {
        saveTempDb(db);
    }
}

module.exports = {
    loadTempDb,
    saveTempDb,
    setUserConfig,
    getUserConfig,
    deleteUserConfig,
    deleteAllUserConfigs,
    cleanExpiredConfigs
};
