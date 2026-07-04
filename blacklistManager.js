const fs = require('fs');
const path = require('path');

const blacklistPath = path.join(__dirname, '../DataBaseJson/blacklist.json');

function loadBlacklist() {
    if (fs.existsSync(blacklistPath)) {
        try {
            return JSON.parse(fs.readFileSync(blacklistPath, 'utf8'));
        } catch {
            return { users: [] };
        }
    }
    return { users: [] };
}

function saveBlacklist(data) {
    fs.writeFileSync(blacklistPath, JSON.stringify(data, null, 2));
}

function isUserBlacklisted(userId) {
    const data = loadBlacklist();
    return data.users.includes(userId);
}

function addUserToBlacklist(userId) {
    const data = loadBlacklist();
    if (!data.users.includes(userId)) {
        data.users.push(userId);
        saveBlacklist(data);
        return true;
    }
    return false;
}

function removeUserFromBlacklist(userId) {
    const data = loadBlacklist();
    const index = data.users.indexOf(userId);
    if (index > -1) {
        data.users.splice(index, 1);
        saveBlacklist(data);
        return true;
    }
    return false;
}

function getBlacklistedUsers() {
    const data = loadBlacklist();
    return data.users;
}

function getBlacklistCount() {
    const data = loadBlacklist();
    return data.users.length;
}

module.exports = {
    isUserBlacklisted,
    addUserToBlacklist,
    removeUserFromBlacklist,
    getBlacklistedUsers,
    getBlacklistCount
};
