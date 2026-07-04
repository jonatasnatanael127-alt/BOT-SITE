const fs = require('fs');
const path = require('path');

const configPath = path.join(__dirname, '../DataBaseJson/RichConfigs.json');
const activePresences = new Map();

function loadRichConfigs() {
    if (fs.existsSync(configPath)) {
        return JSON.parse(fs.readFileSync(configPath, 'utf8'));
    }
    return {};
}

function saveRichConfigs(configs) {
    const sortedUserIds = Object.keys(configs).sort();
    const optimizedConfigs = {};
    
    for (const userId of sortedUserIds) {
        const config = configs[userId];
        const optimized = {};
        if (config.botId) optimized.botId = config.botId;
        if (config.imageUrl) optimized.imageUrl = config.imageUrl;
        if (config.titulo) optimized.titulo = config.titulo;
        if (config.descricao) optimized.descricao = config.descricao;
        if (config.active) optimized.active = config.active;
        if (config.startTimestamp) optimized.startTimestamp = config.startTimestamp;
        if (config.buttons && config.buttons.length > 0) optimized.buttons = config.buttons;
        optimizedConfigs[userId] = optimized;
    }
    
    fs.writeFileSync(configPath, JSON.stringify(optimizedConfigs, null, 2));
}

function getUserRichConfig(userId) {
    const configs = loadRichConfigs();
    return configs[userId] || null;
}

function setUserRichConfig(userId, config) {
    const configs = loadRichConfigs();
    const existingConfig = configs[userId] || {};
    const newConfig = { 
        imageUrl: config.imageUrl,
        titulo: config.titulo,
        descricao: config.descricao
    };
    if (existingConfig.active) newConfig.active = existingConfig.active;
    if (existingConfig.startTimestamp) newConfig.startTimestamp = existingConfig.startTimestamp;
    if (existingConfig.buttons && existingConfig.buttons.length > 0) newConfig.buttons = existingConfig.buttons;
    if (existingConfig.botId) newConfig.botId = existingConfig.botId;
    configs[userId] = newConfig;
    saveRichConfigs(configs);
}

function getUserButtons(userId) {
    const config = getUserRichConfig(userId);
    return config?.buttons || [];
}

function addUserButton(userId, button) {
    const configs = loadRichConfigs();
    if (!configs[userId]) {
        configs[userId] = { buttons: [] };
    }
    if (!configs[userId].buttons) {
        configs[userId].buttons = [];
    }
    if (configs[userId].buttons.length < 2) {
        configs[userId].buttons.push(button);
        saveRichConfigs(configs);
    }
}

function updateUserButton(userId, buttonIndex, button) {
    const configs = loadRichConfigs();
    if (configs[userId] && configs[userId].buttons && configs[userId].buttons[buttonIndex]) {
        configs[userId].buttons[buttonIndex] = button;
        saveRichConfigs(configs);
    }
}

function removeUserButton(userId, buttonIndex) {
    const configs = loadRichConfigs();
    if (configs[userId] && configs[userId].buttons && configs[userId].buttons[buttonIndex] !== undefined) {
        configs[userId].buttons.splice(buttonIndex, 1);
        if (configs[userId].buttons.length === 0) delete configs[userId].buttons;
        saveRichConfigs(configs);
    }
}

function clearUserButtons(userId) {
    const configs = loadRichConfigs();
    if (configs[userId]) {
        delete configs[userId].buttons;
        saveRichConfigs(configs);
    }
}

function clearUserRichConfig(userId) {
    const configs = loadRichConfigs();
    delete configs[userId];
    saveRichConfigs(configs);
}

function setRichPresenceActive(userId, active, startTimestamp = null) {
    const configs = loadRichConfigs();
    if (configs[userId]) {
        if (active) {
            configs[userId].active = active;
            if (startTimestamp) configs[userId].startTimestamp = startTimestamp;
        } else {
            delete configs[userId].active;
            delete configs[userId].startTimestamp;
        }
        saveRichConfigs(configs);
    }
}

async function startRichPresence(userId, token, config) {
    if (activePresences.has(userId)) {
        await stopRichPresence(userId);
        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (!config || !config.imageUrl || !config.titulo || !config.descricao) {
        throw new Error('Configuração incompleta');
    }

    const { Client, RichPresence } = require('discord.js-selfbot-v13');
    
    const client = new Client({ 
        checkUpdate: false,
        ws: {
            properties: {
                os: 'Windows',
                browser: 'Discord Client',
                device: 'desktop'
            }
        }
    });
    
    client.on('error', (error) => {
        console.error(`Erro no cliente RPC ${userId}:`, error.message);
    });

    client.on('disconnect', () => {
        console.log(`Cliente RPC ${userId} desconectado`);
    });

    const eventsToIgnore = [
        'messageCreate', 'messageUpdate', 'messageDelete',
        'guildMemberAdd', 'guildMemberRemove', 'guildMemberUpdate',
        'channelCreate', 'channelUpdate', 'channelDelete',
        'roleCreate', 'roleUpdate', 'roleDelete',
        'typingStart', 'voiceStateUpdate', 'presenceUpdate',
        'guildCreate', 'guildUpdate', 'guildDelete'
    ];
    
    eventsToIgnore.forEach(event => {
        client.on(event, () => {});
    });
    
    try {
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                reject(new Error('Timeout ao conectar'));
            }, 30000);

            client.once('ready', async () => {
                clearTimeout(timeout);
                try {
                    setInterval(() => {
                        if (client.guilds?.cache) {
                            client.guilds.cache.forEach(guild => {
                                if (guild.members?.cache) guild.members.cache.clear();
                                if (guild.channels?.cache) guild.channels.cache.clear();
                                if (guild.roles?.cache) guild.roles.cache.clear();
                            });
                        }
                        if (client.users?.cache) {
                            const keepUsers = [client.user?.id];
                            client.users.cache.sweep(user => !keepUsers.includes(user.id));
                        }
                        if (client.channels?.cache) client.channels.cache.clear();
                    }, 60000);
                    
                    let largeImageKey;
                    if (config.imageUrl.startsWith('https://cdn.discordapp.com/')) {
                        largeImageKey = config.imageUrl.replace('https://cdn.discordapp.com/', 'mp:');
                    } else if (config.imageUrl.startsWith('http://') || config.imageUrl.startsWith('https://')) {
                        largeImageKey = config.imageUrl;
                    } else {
                        largeImageKey = 'mp:embed/avatars/0.png';
                    }

                    const startTimestamp = config.startTimestamp || Date.now();

                    const rpc = new RichPresence(client)
                        .setApplicationId(client.user.id)
                        .setType('PLAYING')
                        .setName(config.titulo.substring(0, 128))
                        .setDetails(config.descricao.substring(0, 128))
                        .setAssetsLargeImage(largeImageKey)
                        .setAssetsLargeText('suf Tools')
                        .setStartTimestamp(startTimestamp);

                    const buttons = config.buttons || [];
                    if (buttons.length > 0) {
                        buttons.forEach(btn => {
                            rpc.addButton(btn.nome, btn.url);
                        });
                    } else {
                        rpc.addButton('suf Tools', 'https://discord.gg/UtuC23xmuw');
                    }

                    await client.user.setPresence({
                        activities: [rpc.toJSON()],
                        status: 'online'
                    });

                    activePresences.set(userId, { client, rpc, config, startTimestamp });
                    setRichPresenceActive(userId, true, startTimestamp);

                    resolve();
                } catch (error) {
                    console.error(`Erro ao configurar Rich Presence para ${userId}:`, error.message);
                    if (client) {
                        client.destroy();
                    }
                    activePresences.delete(userId);
                    reject(error);
                }
            });

            client.login(token).catch(reject);
        });

    } catch (error) {
        console.error(`Erro ao iniciar Rich Presence para ${userId}:`, error.message);
        if (client) {
            client.destroy();
        }
        activePresences.delete(userId);
        throw error;
    }
}

async function restartRichPresence(userId, token) {
    const savedConfig = getUserRichConfig(userId);
    const presence = activePresences.get(userId);
    const startTimestamp = savedConfig?.startTimestamp || presence?.startTimestamp || Date.now();
    
    if (presence) {
        try {
            if (presence.client) {
                presence.client.removeAllListeners();
                if (presence.client.user) {
                    try {
                        await presence.client.user.setPresence({ 
                            activities: [], 
                            status: 'online' 
                        });
                    } catch (e) {}
                }
                presence.client.destroy();
            }
        } catch (error) {
            console.error(`Erro ao parar Rich Presence para ${userId}:`, error.message);
        }
        activePresences.delete(userId);
    }

    const finalConfig = {
        ...savedConfig,
        startTimestamp: startTimestamp
    };

    await startRichPresence(userId, token, finalConfig);
}

async function stopRichPresence(userId) {
    const presence = activePresences.get(userId);
    if (presence) {
        try {
            if (presence.client) {
                presence.client.removeAllListeners();
                if (presence.client.user) {
                    try {
                        await presence.client.user.setPresence({ 
                            activities: [], 
                            status: 'online' 
                        });
                    } catch (e) {}
                }
                presence.client.destroy();
            }
        } catch (error) {
            console.error(`Erro ao parar Rich Presence para ${userId}:`, error.message);
        }
        activePresences.delete(userId);
    }
    
    setRichPresenceActive(userId, false);
}

function isRichPresenceActive(userId) {
    return activePresences.has(userId);
}

async function restoreRichPresences() {
    const { loadTokens } = require('./tokenManager');
    const tokens = loadTokens();
    const configs = loadRichConfigs();

    for (const userId in configs) {
        const config = configs[userId];
        if (config.active && tokens[userId]) {
            try {
                await startRichPresence(userId, tokens[userId], config);
                console.log(`Rich Presence restaurado para usuário ${userId}`);
                await new Promise(resolve => setTimeout(resolve, 3000));
            } catch (error) {
                console.error(`Erro ao restaurar Rich Presence para ${userId}:`, error.message);
                setRichPresenceActive(userId, false);
            }
        }
    }
}

module.exports = {
    getUserRichConfig,
    setUserRichConfig,
    clearUserRichConfig,
    startRichPresence,
    stopRichPresence,
    restartRichPresence,
    isRichPresenceActive,
    restoreRichPresences,
    getUserButtons,
    addUserButton,
    updateUserButton,
    removeUserButton,
    clearUserButtons
};
