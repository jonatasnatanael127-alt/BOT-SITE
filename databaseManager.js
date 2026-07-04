const fs = require('fs');
const path = require('path');

const databasesPath = path.join(__dirname, '../DataBaseJson');
const dbCache = new Map();

function getDatabasePath(functionName) {
    return path.join(databasesPath, `${functionName}.json`);
}

function loadDatabase(functionName) {
    if (dbCache.has(functionName)) {
        return dbCache.get(functionName);
    }

    const dbPath = getDatabasePath(functionName);
    if (fs.existsSync(dbPath)) {
        try {
            const data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
            dbCache.set(functionName, data);
            return data;
        } catch (error) {
            return {};
        }
    }
    return {};
}

function saveDatabase(functionName, data) {
    const dbPath = getDatabasePath(functionName);
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    dbCache.set(functionName, data);
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2));
}

function setUserData(functionName, userId, data) {
    const db = loadDatabase(functionName);
    if (!db[userId]) {
        db[userId] = {};
    }
    db[userId] = {
        ...data,
        timestamp: Date.now()
    };
    saveDatabase(functionName, db);
}

function getUserData(functionName, userId) {
    const db = loadDatabase(functionName);
    return db[userId] || null;
}

function deleteUserData(functionName, userId) {
    const db = loadDatabase(functionName);
    if (db[userId]) {
        delete db[userId];
        saveDatabase(functionName, db);
    }
}

function clearAllUserData(userId) {
    const functionDatabases = [
        'statusRotator',
        'channelFlooder',
        'voiceFarmer',
        'divulgationSystem',
        'dmCleaner',
        'dmCloser',
        'friendRemover',
        'serverLeaver',
        'serverCleaner',
        'serverCloner',
        'siteCloner',
        'messageExtractor'
    ];

    for (const functionName of functionDatabases) {
        deleteUserData(functionName, userId);
    }
}

async function validateAndCleanDatabases() {
    const { loadTokens, validateToken, removeToken } = require('./tokenManager');
    const tokens = loadTokens();

    const functionDatabases = [
        'statusRotator',
        'channelFlooder',
        'voiceFarmer',
        'divulgationSystem',
        'dmCleaner',
        'dmCloser',
        'friendRemover',
        'serverLeaver',
        'serverCleaner',
        'serverCloner',
        'siteCloner',
        'messageExtractor'
    ];

    for (const functionName of functionDatabases) {
        const db = loadDatabase(functionName);
        const userIds = Object.keys(db);

        for (const userId of userIds) {
            const token = tokens[userId];

            if (!token) {
                deleteUserData(functionName, userId);
                continue;
            }

            const isValid = await validateToken(token, true, userId);
            if (!isValid) {
                deleteUserData(functionName, userId);
            }
        }
    }
    dbCache.clear();
}

module.exports = {
    loadDatabase,
    saveDatabase,
    setUserData,
    getUserData,
    deleteUserData,
    clearAllUserData,
    validateAndCleanDatabases,
    getDatabasePath
};