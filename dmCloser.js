const activeDMClosers = new Map();
const { loadTokens, validateToken } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');

async function fecharDMs(interaction, token) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const isValid = await validateToken(token, false);
    
    if (!isValid) {
        await interaction.editReply({
            content: "Ops! Parece que seu token está inválido.\n-# Volte ao painel do Suf Tools, e coloque um novo token."
        });
        return;
    }

    const abortController = new AbortController();
    activeDMClosers.set(userId, abortController);

    const headers = {
        'Authorization': token,
        'Content-Type': 'application/json'
    };

    async function waitForRateLimit(retryAfter = 1000) {
        console.log(`Rate limit detectado. Aguardando ${retryAfter}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function closeDMWithRetry(channelId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/channels/${channelId}`, {
                    method: 'DELETE',
                    headers
                });

                if (deleteResponse.ok || deleteResponse.status === 204) {
                    return true;
                }

                if (deleteResponse.status === 429) {
                    const rateLimitData = await deleteResponse.json().catch(() => ({}));
                    const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                    await waitForRateLimit(retryAfter);
                    continue;
                }
                console.error(`Erro ao fechar DM ${channelId}: ${deleteResponse.status}`);
                return false;
            } catch (error) {
                console.error(`Erro ao fechar DM ${channelId}:`, error);
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }
        return false;
    }

    await interaction.editReply({ content: '**Buscando DMs...**' });

    const channelsResponse = await fetch(`${baseUrl}/users/@me/channels`, { headers });

    if (!channelsResponse.ok) {
        if (channelsResponse.status === 401) {
            await interaction.editReply({
                content: "Ops! Parece que seu token está inválido.\n-# Volte ao painel do Strong Tools, e coloque um novo token."
            });
            return;
        }
        if (channelsResponse.status === 429) {
            const rateLimitData = await channelsResponse.json().catch(() => ({}));
            const retryAfter = (rateLimitData.retry_after || 1) * 1000;
            await waitForRateLimit(retryAfter);
            return fecharDMs(interaction, token);
        }
        throw new Error('Não foi possível buscar as DMs. Verifique seu token.');
    }

    const channels = await channelsResponse.json();
    const dmChannels = channels.filter(c => c.type === 1);

    if (dmChannels.length === 0) {
        await interaction.editReply({ content: '**Nenhuma DM encontrada para fechar.**' });
        return;
    }

    await interaction.editReply({ content: `**Encontradas ${dmChannels.length} DMs. Iniciando fechamento...**` });

    let totalDMsFechadas = 0;

    for (let i = 0; i < dmChannels.length; i++) {
        if (abortController.signal.aborted) {
            activeDMClosers.delete(userId);
            await interaction.editReply({ content: '**Execução parada!**', components: [] });
            return;
        }

        const channel = dmChannels[i];
        const recipientName = channel.recipients?.[0]?.username || 'Desconhecido';

        await interaction.editReply({
            content: `Fechando DMs... (${i + 1}/${dmChannels.length})\nDM atual: ${recipientName}\nDMs fechadas: ${totalDMsFechadas}`,
            components: [{
                type: 1,
                components: [{
                    type: 2,
                    label: 'Parar Execução',
                    style: 4,
                    custom_id: `stop_dm_closer_${userId}`
                }]
            }]
        }).catch(() => {});

        const success = await closeDMWithRetry(channel.id);

        if (success) {
            totalDMsFechadas++;
            console.log(`DM fechada com ${recipientName}`);
        }

        await new Promise(resolve => setTimeout(resolve, 800));
    }

    activeDMClosers.delete(userId);
    
    const { removeExecution } = require('./executionManager');
    removeExecution(userId, 'dm_closer');
    
    await interaction.editReply({
        content: `Fechamento de DMs concluído!\n\nDMs fechadas: ${totalDMsFechadas}`,
        components: []
    });

    const { sendLogEmbed } = require('../Eventos/logsManager');
    if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Fechar DMs');
    }
}

async function stopDMCloser(userId) {
    if (activeDMClosers.has(userId)) {
        const controller = activeDMClosers.get(userId);
        controller.abort();
        return true;
    }
    return false;
}

async function handleFecharDmsSelect(interaction, token) {
    try {
        const isValid = await validateToken(token, false);
        
        if (!isValid) {
            await interaction.editReply({
                content: "Ops! Parece que seu token está inválido.\n-# Volte ao painel do Strong Tools, e coloque um novo token."
            });
            return false;
        }
        await fecharDMs(interaction, token);
    } catch (error) {
        await interaction.editReply({
            content: `Erro ao fechar DMs: ${error.message}`
        });
        return false;
    }
    return true;
}

module.exports = { fecharDMs, handleFecharDmsSelect, stopDMCloser };