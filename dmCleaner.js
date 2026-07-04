const activeDMCleaners = new Map();

async function limparDMs(interaction, token) {
    const { validateToken } = require('./tokenManager');
    const userId = interaction.user.id;
    
    const isValid = await validateToken(token, true, userId);
    
    if (!isValid) {
        await interaction.editReply({
            content: 'Ops! Parece que seu token está inválido.\n-# Volte ao painel do Suf Tools, e coloque um novo token.'
        });
        return;
    }

    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';

    const abortController = new AbortController();
    activeDMCleaners.set(userId, abortController);

    const headers = {
        'Authorization': token,
        'Content-Type': 'application/json'
    };

    async function waitForRateLimit(retryAfter = 1000) {
        console.log(`Rate limit detectado. Aguardando ${retryAfter}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function deleteMessageWithRetry(channelId, messageId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/channels/${channelId}/messages/${messageId}`, {
                    method: 'DELETE',
                    headers
                });

                if (deleteResponse.ok) {
                    return true;
                }

                if (deleteResponse.status === 429) {
                    const rateLimitData = await deleteResponse.json().catch(() => ({}));
                    const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                    await waitForRateLimit(retryAfter);
                    continue;
                }
                console.error(`Erro ao deletar mensagem ${messageId}: ${deleteResponse.status}`);
                return false;
            } catch (error) {
                console.error(`Erro ao deletar mensagem ${messageId}:`, error);
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }
        return false;
    }

    await interaction.editReply({ content: '**Buscando DMs...**' });

    const meResponse = await fetch(`${baseUrl}/users/@me`, { headers });
    if (!meResponse.ok) {
        throw new Error('Não foi possível buscar informações do usuário.');
    }
    const me = await meResponse.json();
    const myId = me.id;

    const channelsResponse = await fetch(`${baseUrl}/users/@me/channels`, { headers });
    if (!channelsResponse.ok) {
        throw new Error('Não foi possível buscar as DMs. Verifique seu token.');
    }
    const channels = await channelsResponse.json();
    const dmChannels = channels.filter(c => c.type === 1);

    if (dmChannels.length === 0) {
        await interaction.editReply({ content: '**Nenhuma DM encontrada.**' });
        return;
    }

    await interaction.editReply({ content: `**Encontradas ${dmChannels.length} DMs. Iniciando limpeza...**` });

    let totalMensagensApagadas = 0;

    for (let i = 0; i < dmChannels.length; i++) {
        if (abortController.signal.aborted) {
            activeDMCleaners.delete(userId);
            await interaction.editReply({ content: '**Execução parada!**', components: [] });
            return;
        }

        const channel = dmChannels[i];
        const recipientName = channel.recipients?.[0]?.username || 'Desconhecido';

        await interaction.editReply({
            content: `Limpando DMs... (${i + 1}/${dmChannels.length})\nDM atual: ${recipientName}\nMensagens apagadas: ${totalMensagensApagadas}`,
            components: [{
                type: 1,
                components: [{
                    type: 2,
                    label: 'Parar Execução',
                    style: 4,
                    custom_id: `stop_dm_cleaner_${userId}`
                }]
            }]
        });

        let mensagensApagadas = 0;
        let lastMessageId = null;
        let hasMoreMessages = true;

        while (hasMoreMessages) {
            if (abortController.signal.aborted) {
                activeDMCleaners.delete(userId);
                await interaction.editReply({ content: '**Execução parada!**', components: [] });
                return;
            }
            const url = lastMessageId
                ? `${baseUrl}/channels/${channel.id}/messages?before=${lastMessageId}&limit=100`
                : `${baseUrl}/channels/${channel.id}/messages?limit=100`;

            const messagesResponse = await fetch(url, { headers });

            if (!messagesResponse.ok) {
                if (messagesResponse.status === 429) {
                    const rateLimitData = await messagesResponse.json().catch(() => ({}));
                    const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                    await waitForRateLimit(retryAfter);
                    continue;
                }
                console.error(`Erro ao buscar mensagens do canal ${channel.id}: ${messagesResponse.status}`);
                break;
            }

            const messages = await messagesResponse.json();

            if (messages.length === 0) {
                hasMoreMessages = false;
                break;
            }

            const myMessages = messages.filter(m => m.author.id === myId);

            if (myMessages.length === 0 && messages.length > 0) {
                lastMessageId = messages[messages.length - 1].id;

                if (messages.length < 100) {
                    hasMoreMessages = false;
                }
                continue;
            }

            for (const message of myMessages) {
                const success = await deleteMessageWithRetry(channel.id, message.id);

                if (success) {
                    mensagensApagadas++;
                    totalMensagensApagadas++;
                }

                await new Promise(resolve => setTimeout(resolve, 1000));

                if (mensagensApagadas % 5 === 0) {
                    await interaction.editReply({
                        content: `Limpando DMs... (${i + 1}/${dmChannels.length})\nDM atual: ${recipientName}\nMensagens apagadas: ${totalMensagensApagadas}`
                    }).catch(() => {});
                }
            }

            lastMessageId = messages[messages.length - 1].id;

            if (messages.length < 100) {
                hasMoreMessages = false;
            }

            await new Promise(resolve => setTimeout(resolve, 500));
        }

        console.log(`${mensagensApagadas} mensagens apagadas da DM com ${recipientName}`);
    }

    activeDMCleaners.delete(userId);
    await interaction.editReply({
        content: `Limpeza de DMs concluída!\n\nMensagens deletadas: ${totalMensagensApagadas}`,
        components: []
    });

    const { sendLogEmbed } = require('../Eventos/logsManager');
    if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Limpar DMs');
    }
}

async function stopDMCleaner(userId) {
    if (activeDMCleaners.has(userId)) {
        const controller = activeDMCleaners.get(userId);
        controller.abort();
        return true;
    }
    return false;
}

async function handleLimparDmsSelect(interaction, token) {
    const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

    const modal = new ModalBuilder()
        .setCustomId('modal_limpar_dms')
        .setTitle('Limpar DMs');

    const dmIdInput = new TextInputBuilder()
        .setCustomId('dm_id_input')
        .setLabel('ID da DM (Opcional)')
        .setPlaceholder('Deixe em branco para limpar todas as DMs')
        .setStyle(TextInputStyle.Short)
        .setRequired(false);

    const row = new ActionRowBuilder().addComponents(dmIdInput);
    modal.addComponents(row);

    await interaction.showModal(modal);
    return true;
}

async function handleLimparDmsModal(interaction, token) {
    await interaction.deferReply({ ephemeral: true });

    const dmIdInput = interaction.fields.getTextInputValue('dm_id_input').trim();

    try {
        if (dmIdInput) {
            await limparDMEspecifica(interaction, token, dmIdInput);
        } else {
            await limparDMs(interaction, token);
        }
    } catch (error) {
        console.error(error);
        await interaction.editReply({
            content: `Erro ao limpar DMs: ${error.message}`
        });
    }
    return true;
}

async function limparDMEspecifica(interaction, token, channelId) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const abortController = new AbortController();
    activeDMCleaners.set(userId, abortController);

    const headers = {
        'Authorization': token,
        'Content-Type': 'application/json'
    };

    async function waitForRateLimit(retryAfter = 1000) {
        console.log(`Rate limit detectado. Aguardando ${retryAfter}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function deleteMessageWithRetry(channelId, messageId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/channels/${channelId}/messages/${messageId}`, {
                    method: 'DELETE',
                    headers
                });

                if (deleteResponse.ok) {
                    return true;
                }

                if (deleteResponse.status === 429) {
                    const rateLimitData = await deleteResponse.json().catch(() => ({}));
                    const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                    await waitForRateLimit(retryAfter);
                    continue;
                }
                console.error(`Erro ao deletar mensagem ${messageId}: ${deleteResponse.status}`);
                return false;
            } catch (error) {
                console.error(`Erro ao deletar mensagem ${messageId}:`, error);
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }
        return false;
    }

    await interaction.editReply({ content: '**Verificando DM...**' });

    const meResponse = await fetch(`${baseUrl}/users/@me`, { headers });
    if (!meResponse.ok) {
        throw new Error('Não foi possível buscar informações do usuário.');
    }
    const me = await meResponse.json();
    const myId = me.id;

    const channelResponse = await fetch(`${baseUrl}/channels/${channelId}`, { headers });
    if (!channelResponse.ok) {
        throw new Error('DM não encontrada ou ID inválido.');
    }
    const channel = await channelResponse.json();

    if (channel.type !== 1) {
        throw new Error('O ID fornecido não é de uma DM.');
    }

    const recipientName = channel.recipients?.[0]?.username || 'Desconhecido';

    await interaction.editReply({ content: `**Iniciando limpeza da DM com ${recipientName}...**` });

    let totalMensagensApagadas = 0;
    let lastMessageId = null;
    let hasMoreMessages = true;

    while (hasMoreMessages) {
        if (abortController.signal.aborted) {
            activeDMCleaners.delete(userId);
            await interaction.editReply({ content: '**Execução parada!**', components: [] });
            return;
        }

        const url = lastMessageId
            ? `${baseUrl}/channels/${channelId}/messages?before=${lastMessageId}&limit=100`
            : `${baseUrl}/channels/${channelId}/messages?limit=100`;

        const messagesResponse = await fetch(url, { headers });

        if (!messagesResponse.ok) {
            if (messagesResponse.status === 429) {
                const rateLimitData = await messagesResponse.json().catch(() => ({}));
                const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                await waitForRateLimit(retryAfter);
                continue;
            }
            console.error(`Erro ao buscar mensagens: ${messagesResponse.status}`);
            break;
        }

        const messages = await messagesResponse.json();

        if (messages.length === 0) {
            hasMoreMessages = false;
            break;
        }

        const myMessages = messages.filter(m => m.author.id === myId);

        if (myMessages.length === 0 && messages.length > 0) {
            lastMessageId = messages[messages.length - 1].id;
            if (messages.length < 100) {
                hasMoreMessages = false;
            }
            continue;
        }

        for (const message of myMessages) {
            const success = await deleteMessageWithRetry(channelId, message.id);

            if (success) {
                totalMensagensApagadas++;
            }

            await new Promise(resolve => setTimeout(resolve, 1000));

            if (totalMensagensApagadas % 5 === 0) {
                await interaction.editReply({
                    content: `Limpando DM com ${recipientName}...\nMensagens apagadas: ${totalMensagensApagadas}`,
                    components: [{
                        type: 1,
                        components: [{
                            type: 2,
                            label: 'Parar Execução',
                            style: 4,
                            custom_id: `stop_dm_cleaner_${userId}`
                        }]
                    }]
                }).catch(() => {});
            }
        }

        lastMessageId = messages[messages.length - 1].id;

        if (messages.length < 100) {
            hasMoreMessages = false;
        }

        await new Promise(resolve => setTimeout(resolve, 500));
    }

    activeDMCleaners.delete(userId);
    await interaction.editReply({
        content: `Limpeza da DM com ${recipientName} concluída!\n\nMensagens deletadas: ${totalMensagensApagadas}`,
        components: []
    });

    const { sendLogEmbed } = require('../Eventos/logsManager');
    if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Limpar DMs');
    }
}

module.exports = { limparDMs, handleLimparDmsSelect, handleLimparDmsModal, stopDMCleaner };