const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../DataBaseJson/AutoBumpConfigs.json');
const activeBumps = new Map();
const userClients = new Map();

const BUMP_INTERVAL = 2 * 60 * 60 * 1000;
const BUMP_BOT_ID = '302050872383242240';

function loadAutoBumpConfigs() {
    try {
        if (!fs.existsSync(configPath)) {
            saveAutoBumpConfigs({});
            return {};
        }
        const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        return data.users || {};
    } catch (error) {
        console.error('Erro ao carregar configs:', error);
        return {};
    }
}

function saveAutoBumpConfigs(configs) {
    try {
        const dir = path.dirname(configPath);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(configPath, JSON.stringify({ users: configs }, null, 2));
    } catch (error) {
        console.error('Erro ao salvar configs:', error);
    }
}

function getUserAutoBumpConfig(userId) {
    const configs = loadAutoBumpConfigs();
    return configs[userId] || null;
}

function setUserAutoBumpConfig(userId, config) {
    const configs = loadAutoBumpConfigs();
    configs[userId] = {
        serverId: config.serverId,
        channelId: config.channelId,
        isActive: false,
        lastBump: null,
        nextBump: null
    };
    saveAutoBumpConfigs(configs);
}

function clearUserAutoBumpConfig(userId) {
    const configs = loadAutoBumpConfigs();
    delete configs[userId];
    saveAutoBumpConfigs(configs);
}

function updateBumpTimestamps(userId) {
    const configs = loadAutoBumpConfigs();
    if (!configs[userId]) return;

    const now = Date.now();
    configs[userId].lastBump = now;
    configs[userId].nextBump = now + BUMP_INTERVAL;
    
    saveAutoBumpConfigs(configs);
}

function setAutoBumpActive(userId, isActive) {
    const configs = loadAutoBumpConfigs();
    if (!configs[userId]) return;

    configs[userId].isActive = isActive;
    
    if (isActive && !configs[userId].lastBump) {
        configs[userId].lastBump = null;
        configs[userId].nextBump = null;
    }
    
    saveAutoBumpConfigs(configs);
}

async function getOrCreateClient(userId, token) {
    if (userClients.has(userId)) {
        const client = userClients.get(userId);
        if (client.isReady()) {
            return client;
        }
        client.destroy();
        userClients.delete(userId);
    }

    const { Client } = require('discord.js-selfbot-v13');
    const client = new Client({ 
        checkUpdate: false,
        ws: { properties: { os: 'Windows', browser: 'Discord Client', device: 'desktop' } }
    });

    await client.login(token);
    userClients.set(userId, client);
    return client;
}

async function executeBump(userId, token, config) {
    try {
        const client = await getOrCreateClient(userId, token);
        
        const guild = client.guilds.cache.get(config.serverId);
        if (!guild) throw new Error('Servidor não encontrado');

        const channel = guild.channels.cache.get(config.channelId);
        if (!channel) throw new Error('Canal não encontrado');

        await channel.sendSlash(BUMP_BOT_ID, 'bump');
        updateBumpTimestamps(userId);
        
        console.log(`Bump executado com sucesso para usuário ${userId}`);
    } catch (error) {
        const client = userClients.get(userId);
        if (client) {
            client.destroy();
            userClients.delete(userId);
        }
        throw error;
    }
}

async function startAutoBump(userId, token, config) {
    if (activeBumps.has(userId)) {
        stopAutoBump(userId);
    }

    if (!config?.serverId || !config?.channelId) {
        throw new Error('Configuração incompleta');
    }

    if (!token) {
        throw new Error('Token não fornecido');
    }

    try {
        await executeBump(userId, token, config);

        const timeout = setInterval(async () => {
            try {
                await executeBump(userId, token, config);
                
                const bump = activeBumps.get(userId);
                if (bump) {
                    bump.failCount = 0;
                }
            } catch (error) {
                console.error(`Erro no bump agendado para ${userId}:`, error.message);
                
                const bump = activeBumps.get(userId);
                if (bump) {
                    bump.failCount = (bump.failCount || 0) + 1;
                    
                    if (bump.failCount >= 3) {
                        console.log(`Desativando Auto Bump para ${userId} após 3 falhas consecutivas`);
                        stopAutoBump(userId);
                    }
                }
            }
        }, BUMP_INTERVAL);

        activeBumps.set(userId, {
            timeout,
            config: { serverId: config.serverId, channelId: config.channelId },
            failCount: 0
        });

        setAutoBumpActive(userId, true);

    } catch (error) {
        activeBumps.delete(userId);
        throw error;
    }
}

function stopAutoBump(userId) {
    const bump = activeBumps.get(userId);
    
    if (bump?.timeout) {
        clearInterval(bump.timeout);
    }
    
    activeBumps.delete(userId);
    
    const client = userClients.get(userId);
    if (client) {
        client.destroy();
        userClients.delete(userId);
    }
    
    setAutoBumpActive(userId, false);
}

function isAutoBumpActive(userId) {
    return activeBumps.has(userId);
}

async function restoreAutoBumps() {
    const configs = loadAutoBumpConfigs();
    const { loadTokens } = require('./tokenManager');
    const tokens = loadTokens();

    let restored = 0;
    let failed = 0;

    for (const [userId, config] of Object.entries(configs)) {
        if (!config.isActive || !config.serverId || !config.channelId) {
            continue;
        }

        const token = tokens[userId];
        if (!token) {
            console.log(`Token não encontrado para usuário ${userId}`);
            setAutoBumpActive(userId, false);
            failed++;
            continue;
        }

        try {
            const now = Date.now();
            const nextBump = config.nextBump;

            if (nextBump && nextBump > now) {
                const delay = nextBump - now;
                console.log(`Aguardando ${Math.round(delay / 1000 / 60)} minutos para próximo bump de ${userId}`);
                
                const timeout = setTimeout(async () => {
                    try {
                        await startAutoBump(userId, token, config);
                        console.log(`Auto Bump iniciado para usuário ${userId}`);
                    } catch (error) {
                        console.error(`Erro ao iniciar bump atrasado para ${userId}:`, error.message);
                        setAutoBumpActive(userId, false);
                    }
                }, delay);

                activeBumps.set(userId, {
                    timeout,
                    config: { serverId: config.serverId, channelId: config.channelId },
                    failCount: 0,
                    isWaiting: true
                });
                
                restored++;
            } else {
                await startAutoBump(userId, token, config);
                restored++;
                console.log(`Auto Bump restaurado para usuário ${userId}`);
            }
        } catch (error) {
            console.error(`Erro ao restaurar Auto Bump para ${userId}:`, error.message);
            setAutoBumpActive(userId, false);
            failed++;
        }
    }

    console.log(`Restauração concluída: ${restored} sucesso, ${failed} falhas`);
}

module.exports = {
    getUserAutoBumpConfig,
    setUserAutoBumpConfig,
    clearUserAutoBumpConfig,
    startAutoBump,
    stopAutoBump,
    isAutoBumpActive,
    restoreAutoBumps,
    updateBumpTimestamps
};