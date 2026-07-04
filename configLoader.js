const fs = require('fs');
const path = require('path');

let cachedConfig = null;
let lastRead = 0;
const CACHE_TIME = 30000; // 30 segundos de cache

function loadConfig() {
    const now = Date.now();
    const configPath = path.join(__dirname, '../config.json');

    if (cachedConfig && (now - lastRead < CACHE_TIME)) {
        return cachedConfig;
    }

    try {
        const data = fs.readFileSync(configPath, 'utf8');
        cachedConfig = JSON.parse(data);
        lastRead = now;
        return cachedConfig;
    } catch (e) {
        console.error("Erro ao carregar config.json:", e);
        return cachedConfig || {};
    }
}

function clearConfigCache() {
    cachedConfig = null;
    lastRead = 0;
}

module.exports = { loadConfig, clearConfigCache };
