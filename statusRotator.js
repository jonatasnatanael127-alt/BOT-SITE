
const axios = require('axios');
const { loadTokens, validateToken } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');
const { isExecutionActive, setExecutionActive: setExec, removeExecution: removeExec } = require('./executionManager');
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle, ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ButtonBuilder, MessageFlags } = require('discord.js');
const { Emojis } = require('../DataBaseJson');
const fs = require('fs');
const path = require('path');

const funcoesBasicasPath = path.join(__dirname, '../DataBaseJson/FuncoesBasicas.json');
const MIN_DELAY = 30;
const RATE_LIMIT_DELAY = 1000;

function processEmoji(emoji) {
    if (!emoji) return null;
    
    if (typeof emoji === 'object' && emoji !== null) {
        return {
            emoji_id: emoji.id || null,
            emoji_name: emoji.name
        };
    }
    
    const emojiStr = String(emoji);
    if (emojiStr.match(/^\d+$/)) {
        return { emoji_id: emojiStr, emoji_name: null };
    }
    
    return { emoji_name: emojiStr, emoji_id: null };
}

function loadFuncoesBasicas() {
    if (fs.existsSync(funcoesBasicasPath)) {
        try {
            return JSON.parse(fs.readFileSync(funcoesBasicasPath, 'utf8'));
        } catch (error) {
            return {};
        }
    }
    return {};
}

function saveFuncoesBasicas(data) {
    fs.writeFileSync(funcoesBasicasPath, JSON.stringify(data, null, 4));
}

function setUserStatusConfig(userId, config) {
    const db = loadFuncoesBasicas();
    if (!db[userId]) {
        db[userId] = {};
    }
    if (!config.startedAt && !db[userId].statusRotator?.startedAt) {
        config.startedAt = Date.now();
    } else if (db[userId].statusRotator?.startedAt) {
        config.startedAt = db[userId].statusRotator.startedAt;
    }
    db[userId].statusRotator = config;
    saveFuncoesBasicas(db);
}

function getRotationTime(userId) {
    const config = getUserStatusConfig(userId);
    if (!config || !config.startedAt) return null;
    
    const timestamp = Math.floor(config.startedAt / 1000);
    return `<t:${timestamp}:R>`;
}

function getUserStatusConfig(userId) {
    const db = loadFuncoesBasicas();
    return db[userId]?.statusRotator || null;
}

function deleteUserStatusConfig(userId) {
    const db = loadFuncoesBasicas();
    if (db[userId]?.statusRotator) {
        delete db[userId].statusRotator;
        if (Object.keys(db[userId]).length === 0) {
            delete db[userId];
        }
        saveFuncoesBasicas(db);
    }
}

const activeRotations = new Map();

function setExecutionActive(userId, functionName) {
    setExec(userId, functionName);
}

function removeExecution(userId, functionName) {
    removeExec(userId, functionName);
}

async function checkUserOnlineStatus(token) {
    try {
        const response = await axios.get('https://discord.com/api/v10/users/@me/settings', {
            headers: {
                'Authorization': token,
                'Content-Type': 'application/json'
            }
        });
        return response.data.status !== 'invisible' && response.data.status !== 'offline';
    } catch (error) {
        return false;
    }
}

async function updateDiscordStatus(token, statusPayload) {
    await new Promise(resolve => setTimeout(resolve, RATE_LIMIT_DELAY));
    
    try {
        return axios.patch(
            'https://discord.com/api/v10/users/@me/settings',
            { custom_status: statusPayload },
            {
                headers: {
                    'Authorization': token,
                    'Content-Type': 'application/json'
                }
            }
        );
    } catch (error) {
        if (error.response?.status === 500) {
            await new Promise(resolve => setTimeout(resolve, 3000));
            return axios.patch(
                'https://discord.com/api/v10/users/@me/settings',
                { custom_status: statusPayload },
                {
                    headers: {
                        'Authorization': token,
                        'Content-Type': 'application/json'
                    }
                }
            );
        }
        throw error;
    }
}

async function alternarStatus(interaction, token, delay, statusList, emojisList = []) {
    const userId = interaction.user.id;

    if (activeRotations.has(userId)) {
        await interaction.editReply({
            content: 'Essa ação já está sendo executada, clique no botão abaixo para finalizar.',
            components: [{
                type: 1,
                components: [{
                    type: 2,
                    label: 'Parar Execução',
                    style: 4,
                    custom_id: `stop_status_rotation_${userId}`
                }]
            }]
        });
        return;
    }

    if (statusList.length === 0) {
        await interaction.editReply({
            content: 'Nenhum status foi definido.'
        });
        return;
    }

    const isOnline = await checkUserOnlineStatus(token);
    if (!isOnline) {
        await interaction.editReply({
            content: 'Você precisa estar online para alternar status!\n-# Mude seu status para online/ausente/não perturbe e tente novamente.'
        });
        return;
    }

    const actualDelay = Math.max(delay, MIN_DELAY);
    setUserStatusConfig(userId, { delay: actualDelay, statusList, emojisList, currentIndex: 0 });
    setExecutionActive(userId, 'statusRotator');

    if (statusList.length === 1) {
        try {
            const statusPayload = {
                text: statusList[0]
            };

            if (emojisList.length > 0 && emojisList[0]) {
                const emojiData = processEmoji(emojisList[0]);
                if (emojiData) {
                    if (emojiData.emoji_id) statusPayload.emoji_id = emojiData.emoji_id;
                    if (emojiData.emoji_name) statusPayload.emoji_name = emojiData.emoji_name;
                }
            }

            await updateDiscordStatus(token, statusPayload);

            await interaction.editReply({
                content: `**Status definido com sucesso!**\nStatus: \`\`${statusList[0]}\`\``
            });
        } catch (error) {
            console.error('Erro ao definir status:', error.response?.data || error.message);
            await interaction.editReply({
                content: `Erro ao definir status: ${error.response?.data?.message || error.message}`
            });
            removeExecution(userId, 'statusRotator');
            deleteUserStatusConfig(userId);
        }
        return;
    }

    let currentIndex = 0;

    const setStatus = async () => {
        try {
            const isOnline = await checkUserOnlineStatus(token);
            if (!isOnline) {
                return;
            }

            const statusPayload = {
                text: statusList[currentIndex]
            };

            if (emojisList.length > currentIndex && emojisList[currentIndex]) {
                const emojiData = processEmoji(emojisList[currentIndex]);
                if (emojiData) {
                    if (emojiData.emoji_id) statusPayload.emoji_id = emojiData.emoji_id;
                    if (emojiData.emoji_name) statusPayload.emoji_name = emojiData.emoji_name;
                }
            }

            await updateDiscordStatus(token, statusPayload);

            currentIndex = (currentIndex + 1) % statusList.length;
            setUserStatusConfig(userId, { delay: actualDelay, statusList, emojisList, currentIndex });
        } catch (error) {
            console.error('Erro ao alternar status:', error.response?.data || error.message);
            if (error.response?.data?.retry_after) {
                await new Promise(resolve => setTimeout(resolve, error.response.data.retry_after * 1000));
            }
        }
    };

    await setStatus();

    const intervalId = setInterval(setStatus, actualDelay * 1000);
    activeRotations.set(userId, { interval: intervalId });

    await interaction.editReply({
        content: `Alternância de status iniciada!\nStatus: ${statusList.map(s => `\`\`${s}\`\``).join(', ')}\nDelay: \`\`${actualDelay}\`\` segundos\n\n-# Para parar a alternância, clique no botão abaixo.`,
        components: [{
            type: 1,
            components: [{
                type: 2,
                label: 'Parar Execução',
                style: 4,
                custom_id: `stop_status_rotation_${userId}`
            }]
        }]
    });
}

async function pararAlternancia(userId) {
    if (activeRotations.has(userId)) {
        const rotationData = activeRotations.get(userId);
        if (rotationData.interval) clearInterval(rotationData.interval);
        activeRotations.delete(userId);
        deleteUserStatusConfig(userId);
        removeExecution(userId, 'statusRotator');
        return true;
    }
    return false;
}

async function limparConfiguracao(userId) {
    if (activeRotations.has(userId)) {
        const rotationData = activeRotations.get(userId);
        if (rotationData.interval) clearInterval(rotationData.interval);
        activeRotations.delete(userId);
    }
    deleteUserStatusConfig(userId);
    removeExecution(userId, 'statusRotator');
    return true;
}

async function alternarStatusRestore(userId, token, delay, statusList, emojisList = [], startIndex = 0) {
    if (activeRotations.has(userId)) {
        const rotationData = activeRotations.get(userId);
        if (rotationData.interval) clearInterval(rotationData.interval);
        activeRotations.delete(userId);
    }

    if (statusList.length === 0) {
        return;
    }

    const isOnline = await checkUserOnlineStatus(token);
    if (!isOnline) {
        setExecutionActive(userId, 'statusRotator');
        return;
    }

    const actualDelay = Math.max(delay, MIN_DELAY);

    if (statusList.length === 1) {
        try {
            const statusPayload = {
                text: statusList[0]
            };

            if (emojisList.length > 0 && emojisList[0]) {
                const emojiData = processEmoji(emojisList[0]);
                if (emojiData) {
                    if (emojiData.emoji_id) statusPayload.emoji_id = emojiData.emoji_id;
                    if (emojiData.emoji_name) statusPayload.emoji_name = emojiData.emoji_name;
                }
            }

            await updateDiscordStatus(token, statusPayload);
        } catch (error) {
            console.error('Erro ao definir status:', error.response?.data || error.message);
            deleteUserStatusConfig(userId);
            removeExecution(userId, 'statusRotator');
        }
        return;
    }

    let currentIndex = startIndex;

    const setStatus = async () => {
        try {
            const isOnline = await checkUserOnlineStatus(token);
            if (!isOnline) {
                return;
            }

            const statusPayload = {
                text: statusList[currentIndex]
            };

            if (emojisList.length > currentIndex && emojisList[currentIndex]) {
                const emojiData = processEmoji(emojisList[currentIndex]);
                if (emojiData) {
                    if (emojiData.emoji_id) statusPayload.emoji_id = emojiData.emoji_id;
                    if (emojiData.emoji_name) statusPayload.emoji_name = emojiData.emoji_name;
                }
            }

            await updateDiscordStatus(token, statusPayload);

            currentIndex = (currentIndex + 1) % statusList.length;
            setUserStatusConfig(userId, { delay: actualDelay, statusList, emojisList, currentIndex });
        } catch (error) {
            console.error('Erro ao alternar status:', error.response?.data || error.message);
            if (error.response?.data?.retry_after) {
                await new Promise(resolve => setTimeout(resolve, error.response.data.retry_after * 1000));
            }
        }
    };

    await setStatus();

    const intervalId = setInterval(setStatus, actualDelay * 1000);
    activeRotations.set(userId, { interval: intervalId });
    setExecutionActive(userId, 'statusRotator');
}

async function handleAlternarStatusModal(interaction) {
    const delayInput = interaction.fields.getTextInputValue('delay_status').trim();
    const statusInput = interaction.fields.getTextInputValue('status_list').trim();
    const emojisInput = interaction.fields.getTextInputValue('emojis_status').trim();
    const userId = interaction.user.id;

    const tokens = loadTokens();
    const token = tokens[userId];

    if (!token) {
        await interaction.reply({
            content: 'Token não encontrado. Configure seu token primeiro.',
            ephemeral: true
        });
        return true;
    }

    const delay = parseInt(delayInput, 10);
    if (isNaN(delay) || delay <= 0) {
        await interaction.reply({
            content: 'Delay inválido. Insira um número de segundos válido.',
            ephemeral: true
        });
        return true;
    }

    if (delay < MIN_DELAY) {
        await interaction.reply({
            content: `Você não pode colocar menos de ${MIN_DELAY}s\n-# isso é segurança para ratelimit`,
            ephemeral: true
        });
        return true;
    }

    const actualDelay = delay;

    const statusList = statusInput.split(',').map(s => s.trim()).filter(s => s.length > 0);

    if (statusList.length === 0) {
        await interaction.reply({
            content: 'Você precisa fornecer pelo menos um status.',
            ephemeral: true
        });
        return true;
    }

    const validatedEmojis = [];

    if (emojisInput.length > 0) {
        const rawEmojis = emojisInput.split(',').map(e => e.trim()).filter(e => e.length > 0);
        const hasCustomEmojis = rawEmojis.some(emoji => emoji.match(/<a?:\w+:\d+>/));

        if (hasCustomEmojis) {
            try {
                const userResponse = await axios.get('https://discord.com/api/v10/users/@me', {
                    headers: { 'Authorization': token }
                });

                const premiumType = userResponse.data.premium_type;

                if (!premiumType || premiumType === 0) {
                    await interaction.reply({
                        content: 'Ops, parece que você não tem nitro para usar emojis personalizados.\n-# Você deve conter uma assinatura de nitro, para usar emojis personalizados!',
                        ephemeral: true
                    });
                    return true;
                }
            } catch (error) {
                await interaction.reply({
                    content: `Erro ao verificar status do nitro: ${error.message}`,
                    ephemeral: true
                });
                return true;
            }
        }

        for (let emoji of rawEmojis) {
            const emojiMatch = emoji.match(/<a?:(\w+):(\d+)>/);
            if (emojiMatch) {
                const emojiId = emojiMatch[2];
                const emojiName = emojiMatch[1];
                const isAnimated = emoji.startsWith('<a:');
                validatedEmojis.push({ name: emojiName, id: emojiId, animated: isAnimated });
            } else {
                validatedEmojis.push({ name: emoji, id: null, animated: false });
            }
        }
    }

    const config = {
        statusList: statusList,
        emojiList: validatedEmojis,
        interval: actualDelay
    };

    setUserStatusConfig(userId, config);

    const statusListDisplay = statusList.slice(0, 3).map(s => `\`${s}\``).join(', ');
    const moreStatus = statusList.length > 3 ? ` +${statusList.length - 3}` : '';
    let statusText = `# Alternar Status\n\nOlá **${interaction.user.username}** ao painel de gerenciamento do **Alternar Status**\n\n**Status Configurações**`;
    statusText += `\n-# Status: ${statusListDisplay}${moreStatus}`;
    statusText += `\n-# Delay: \`${actualDelay}s\``;

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: statusText
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: interaction.client.user.displayAvatarURL() }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('status_rotator_iniciar')
            .setLabel('Iniciar')
            .setEmoji(`${Emojis.get('play')}`)
            .setStyle(3),
        new ButtonBuilder()
            .setCustomId('status_rotator_configurar')
            .setLabel('Configurar')
            .setEmoji(`${Emojis.get('configurar')}`)
            .setStyle(2),
        new ButtonBuilder()
            .setCustomId('status_rotator_preview')
            .setLabel('Preview')
            .setStyle(2)
    );

    container.addActionRowComponents(actionRow);

    const actionRow2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('status_rotator_limpar')
            .setLabel('Limpar')
            .setEmoji(`${Emojis.get('lixeira')}`)
            .setStyle(2)
    );
    container.addActionRowComponents(actionRow2);

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.update({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function iniciarAlternancia(userId, token, interaction) {
    if (activeRotations.has(userId)) {
        await pararAlternancia(userId);
    }

    const config = getUserStatusConfig(userId);
    if (!config) {
        await interaction.editReply({ content: 'Configuração não encontrada!' });
        return;
    }

    const isOnline = await checkUserOnlineStatus(token);
    if (!isOnline) {
        await interaction.editReply({
            content: 'Você precisa estar online para alternar status!\n-# Mude seu status para online/ausente/não perturbe e tente novamente.'
        });
        return;
    }

    setExecutionActive(userId, 'statusRotator');

    const { statusList, emojiList, interval } = config;
    const actualDelay = Math.max(interval, MIN_DELAY);
    let currentIndex = 0;

    const updateStatus = async () => {
        try {
            const isOnline = await checkUserOnlineStatus(token);
            if (!isOnline) {
                return;
            }

            const status = statusList[currentIndex % statusList.length];
            const emoji = emojiList[currentIndex % emojiList.length];

            const customStatusPayload = {
                text: status
            };

            if (emoji) {
                if (emoji.id) {
                    customStatusPayload.emoji_name = emoji.name;
                    customStatusPayload.emoji_id = emoji.id;
                } else {
                    customStatusPayload.emoji_name = emoji.name;
                }
            }

            await updateDiscordStatus(token, customStatusPayload);
            currentIndex = (currentIndex + 1) % statusList.length;
            setUserStatusConfig(userId, { statusList, emojiList, interval: actualDelay, currentIndex });
        } catch (error) {
            console.error('Erro ao alternar status:', error.response?.data || error.message);
            if (error.response?.data?.retry_after) {
                await new Promise(resolve => setTimeout(resolve, error.response.data.retry_after * 1000));
            }
        }
    };

    await updateStatus();

    const rotationInterval = setInterval(updateStatus, actualDelay * 1000);
    activeRotations.set(userId, { interval: rotationInterval });

    const statusListDisplay = statusList.slice(0, 3).map(s => `\`${s}\``).join(', ');
    const moreStatus = statusList.length > 3 ? ` +${statusList.length - 3}` : '';
    const rotationTime = getRotationTime(userId);
    
    let statusText = `# Alternar Status\n\nOlá **${interaction.user.username}** ao painel de gerenciamento do **Alternar Status**\n\n**Status Configurações**`;
    statusText += `\n-# Status: ${statusListDisplay}${moreStatus}`;
    statusText += `\n-# Delay: \`${actualDelay}s\``;
    if (rotationTime) {
        statusText += `\n-# Tempo ativo: ${rotationTime}`;
    }

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: statusText
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: interaction.client.user.displayAvatarURL() }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('status_rotator_parar')
            .setLabel('Parar')
            .setEmoji(`${Emojis.get('pausar')}`)
            .setStyle(4),
        new ButtonBuilder()
            .setCustomId('status_rotator_configurar')
            .setLabel('Configurar')
            .setEmoji(`${Emojis.get('configurar')}`)
            .setStyle(2),
        new ButtonBuilder()
            .setCustomId('status_rotator_preview')
            .setLabel('Preview')
            .setStyle(2)
    );

    container.addActionRowComponents(actionRow);

    const actionRow2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('status_rotator_limpar')
            .setLabel('Limpar')
            .setEmoji(`${Emojis.get('lixeira')}`)
            .setStyle(2)
    );
    container.addActionRowComponents(actionRow2);

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });
}

async function handleAlternarStatusSelect(interaction) {
    const userId = interaction.user.id;
    const existingConfig = getUserStatusConfig(userId);
    const isActive = isExecutionActive(userId, 'statusRotator');

    let statusText = `# Alternar Status\n\nOlá **${interaction.user.username}** ao painel de gerenciamento do **Alternar Status**\n\n**Status Configurações**`;

    if (existingConfig && existingConfig.statusList) {
        const statusList = existingConfig.statusList.slice(0, 3).map(s => `\`${s}\``).join(', ');
        const moreStatus = existingConfig.statusList.length > 3 ? ` +${existingConfig.statusList.length - 3}` : '';
        statusText += `\n-# Status: ${statusList}${moreStatus}`;
        statusText += `\n-# Delay: \`${existingConfig.interval || existingConfig.delay || 'N/A'}s\``;
        
        if (isActive) {
            const rotationTime = getRotationTime(userId);
            if (rotationTime) {
                statusText += `\n-# Tempo ativo: ${rotationTime}`;
            }
        }
    } else {
        statusText += `\n-# Nenhuma configuração definida`;
    }

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: statusText
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: interaction.client.user.displayAvatarURL() }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
    );

    const hasConfig = existingConfig && existingConfig.statusList;

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(isActive ? 'status_rotator_parar' : 'status_rotator_iniciar')
            .setLabel(isActive ? 'Parar' : 'Iniciar')
            .setEmoji(`${Emojis.get(isActive ? 'pausar' : 'play')}`)
            .setStyle(isActive ? 4 : 3)
            .setDisabled(!hasConfig),
        new ButtonBuilder()
            .setCustomId('status_rotator_configurar')
            .setLabel('Configurar')
            .setEmoji(`${Emojis.get('configurar')}`)
            .setStyle(2),
        new ButtonBuilder()
            .setCustomId('status_rotator_preview')
            .setLabel('Preview')
            .setStyle(2)
            .setDisabled(!hasConfig)
    );

    container.addActionRowComponents(actionRow);

    if (hasConfig) {
        const actionRow2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('status_rotator_limpar')
                .setLabel('Limpar')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2)
        );
        container.addActionRowComponents(actionRow2);
    }

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.update({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleClearStatusConfig(interaction) {
    const userId = interaction.user.id;

    const cleared = await limparConfiguracao(userId);

    if (cleared) {
        await interaction.update({
            content: 'Configuração de status limpa com sucesso!\n-# Agora você pode configurar um novo status alternativo.',
            components: []
        });
    } else {
        await interaction.update({
            content: 'Não foi possível limpar a configuração.',
            components: []
        });
    }

    return true;
}

async function handleStatusRotatorConfigurar(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_alternar_status')
        .setTitle('Configurar Status');

    const delayInput = new TextInputBuilder()
        .setCustomId('delay_status')
        .setLabel('Delay (segundos)')
        .setPlaceholder('Ex: 30')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

    const statusListInput = new TextInputBuilder()
        .setCustomId('status_list')
        .setLabel('Lista de Status (separados por vírgula)')
        .setPlaceholder('status1, status2, status3')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

    const emojisInput = new TextInputBuilder()
        .setCustomId('emojis_status')
        .setLabel('Emojis (separados por vírgula)')
        .setPlaceholder('emoji1, emoji2, emoji3')
        .setStyle(TextInputStyle.Short)
        .setRequired(false);

    modal.addComponents(
        new ActionRowBuilder().addComponents(delayInput),
        new ActionRowBuilder().addComponents(statusListInput),
        new ActionRowBuilder().addComponents(emojisInput)
    );

    await interaction.showModal(modal);
    return true;
}

async function handleStatusRotatorIniciar(interaction) {
    const userId = interaction.user.id;
    const config = getUserStatusConfig(userId);

    if (!config || !config.statusList) {
        await interaction.reply({
            content: 'Configure o status antes de iniciar.',
            ephemeral: true
        });
        return true;
    }

    const tokens = loadTokens();
    const token = tokens[userId];

    if (!token) {
        await interaction.reply({
            content: 'Token não encontrado. Configure seu token primeiro.',
            ephemeral: true
        });
        return true;
    }

    await interaction.deferUpdate();

    await iniciarAlternancia(userId, token, interaction);

    return true;
}

async function handleStatusRotatorParar(interaction) {
    const userId = interaction.user.id;

    await interaction.deferUpdate();

    const stopped = await pararAlternancia(userId);

    if (stopped) {
        const config = getUserStatusConfig(userId);
        let statusText = `# Alternar Status\n\nOlá **${interaction.user.username}** ao painel de gerenciamento do **Alternar Status**\n\n**Status Configurações**`;

        if (config && config.statusList) {
            const statusList = config.statusList.slice(0, 3).map(s => `\`${s}\``).join(', ');
            const moreStatus = config.statusList.length > 3 ? ` +${config.statusList.length - 3}` : '';
            statusText += `\n-# Status: ${statusList}${moreStatus}`;
            statusText += `\n-# Delay: \`${config.interval || config.delay || 'N/A'}s\``;
        }

        const container = new ContainerBuilder();
        container.setAccentColor(0x8a2be2);

        container.addSectionComponents(
            new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder({
                        content: statusText
                    })
                )
                .setThumbnailAccessory(
                    new ThumbnailBuilder({
                        media: { url: interaction.client.user.displayAvatarURL() }
                    })
                )
        );

        container.addSeparatorComponents(
            new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
        );

        const actionRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('status_rotator_iniciar')
                .setLabel('Iniciar')
                .setEmoji(`${Emojis.get('play')}`)
                .setStyle(3),
            new ButtonBuilder()
                .setCustomId('status_rotator_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('status_rotator_preview')
                .setLabel('Preview')
                .setStyle(2)
        );

        container.addActionRowComponents(actionRow);

        const actionRow2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('status_rotator_limpar')
                .setLabel('Limpar')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2)
        );
        container.addActionRowComponents(actionRow2);

        const voltarButton = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('voltar_funcoes')
                .setEmoji(`${Emojis.get('voltar')}`)
                .setStyle(2)
        );

        await interaction.editReply({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
    } else {
        await interaction.followUp({
            content: 'Nenhuma alternância ativa encontrada.',
            ephemeral: true
        });
    }

    return true;
}

async function handleStatusRotatorPreview(interaction) {
    const userId = interaction.user.id;
    const config = getUserStatusConfig(userId);

    if (!config || !config.statusList) {
        await interaction.reply({
            content: 'Nenhuma configuração encontrada.',
            ephemeral: true
        });
        return true;
    }

    let previewText = '**Preview dos Status:**\n\n';
    
    for (let i = 0; i < config.statusList.length; i++) {
        const status = config.statusList[i];
        const emoji = config.emojiList?.[i];
        
        let emojiDisplay = '';
        if (emoji) {
            if (emoji.id) {
                emojiDisplay = `<${emoji.animated ? 'a' : ''}:${emoji.name}:${emoji.id}> `;
            } else {
                emojiDisplay = `${emoji.name} `;
            }
        }
        
        previewText += `${i + 1}. ${emojiDisplay}\`${status}\`\n`;
    }

    previewText += `\n**Delay:** \`${config.interval || config.delay}s\``;

    await interaction.reply({
        content: previewText,
        ephemeral: true
    });

    return true;
}

async function handleStatusRotatorLimpar(interaction) {
    const userId = interaction.user.id;

    await interaction.deferUpdate();

    await limparConfiguracao(userId);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Alternar Status\n\nOlá **${interaction.user.username}** ao painel de gerenciamento do **Alternar Status**\n\n**Status Configurações**\n-# Nenhuma configuração definida`
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: interaction.client.user.displayAvatarURL() }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('status_rotator_iniciar')
            .setLabel('Iniciar')
            .setEmoji(`${Emojis.get('play')}`)
            .setStyle(3)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('status_rotator_configurar')
            .setLabel('Configurar')
            .setEmoji(`${Emojis.get('configurar')}`)
            .setStyle(2),
        new ButtonBuilder()
            .setCustomId('status_rotator_preview')
            .setLabel('Preview')
            .setStyle(2)
            .setDisabled(true)
    );

    container.addActionRowComponents(actionRow);

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

module.exports = {
    alternarStatus,
    pararAlternancia,
    limparConfiguracao,
    alternarStatusRestore,
    handleAlternarStatusModal,
    handleAlternarStatusSelect,
    handleClearStatusConfig,
    handleStatusRotatorConfigurar,
    handleStatusRotatorIniciar,
    handleStatusRotatorParar,
    handleStatusRotatorPreview,
    handleStatusRotatorLimpar
};
