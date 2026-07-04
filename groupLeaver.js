const activeGroupLeavers = new Map();

async function sairDeGrupos(interaction, token) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const headers = {
        'Authorization': token,
        'Content-Type': 'application/json'
    };

    if (!interaction.deferred && !interaction.replied) {
        await interaction.deferReply({ ephemeral: true });
    }

    const tokenIsValid = await checkTokenValidity(interaction, token, userId);
    if (!tokenIsValid) {
        await interaction.editReply({ 
            content: 'Token inválido ou expirado. Configure um novo token.'
        });
        return;
    }

    const channelsResponse = await fetch(`${baseUrl}/users/@me/channels`, { headers });

    if (!channelsResponse.ok) {
        await interaction.editReply({ 
            content: 'Não foi possível buscar os grupos. Verifique seu token.'
        });
        return;
    }

    const channels = await channelsResponse.json();
    const groupChannels = channels.filter(c => c.type === 3);

    if (groupChannels.length === 0) {
        await interaction.editReply({ 
            content: 'Ops! Parece que você não está em nenhum grupo.\n-# para que eu consiga limpar você precisa está em grupos bobinho!'
        });
        return;
    }

    const abortController = new AbortController();
    activeGroupLeavers.set(userId, abortController);

    async function waitForRateLimit(retryAfter = 1000) {
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function leaveGroupWithRetry(channelId, maxRetries = 3) {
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
                return false;
            } catch (error) {
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }
        return false;
    }

    await interaction.editReply({ content: '**Buscando grupos...**' });

    await interaction.editReply({
        content: `**Saindo de Todos os Grupos...**\nTotal de grupos: \`\`${groupChannels.length}\`\``
    });

    let totalGruposKitados = 0;
    let ultimoGrupo = '';

    for (let i = 0; i < groupChannels.length; i++) {
        if (abortController.signal.aborted) {
            activeGroupLeavers.delete(userId);
            await interaction.editReply({ content: '**Execução parada!**', components: [] });
            return;
        }

        const group = groupChannels[i];
        const groupName = group.name || 'Sem nome';

        await interaction.editReply({
            content: `**Saindo de Todos os Grupos...**\nTotal de grupos: \`\`${groupChannels.length}\`\`\nSai do grupo: \`\`${groupName}\`\``,
            components: [{
                type: 1,
                components: [{
                    type: 2,
                    label: 'Parar Execução',
                    style: 4,
                    custom_id: `stop_group_leaver_${userId}`
                }]
            }]
        }).catch(() => {});

        const success = await leaveGroupWithRetry(group.id);

        if (success) {
            totalGruposKitados++;
            ultimoGrupo = groupName;
        }

        await new Promise(resolve => setTimeout(resolve, 800));
    }

    activeGroupLeavers.delete(userId);
    
    const { removeExecution } = require('./executionManager');
    removeExecution(userId, 'group_leaver');
    
    await interaction.editReply({
        content: `**Processo Finalizado!**\nGrupos kitados: \`\`${totalGruposKitados}\`\``,
        components: []
    });

    const { sendLogEmbed } = require('../Eventos/logsManager');
    if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Sair de Grupos');
    }
}

async function stopGroupLeaver(userId) {
    if (activeGroupLeavers.has(userId)) {
        const controller = activeGroupLeavers.get(userId);
        controller.abort();
        return true;
    }
    return false;
}

async function handleSairDeGruposSelect(interaction, token) {
    console.log('[handleSairDeGruposSelect] Iniciando');
    console.log('[handleSairDeGruposSelect] interaction.replied:', interaction.replied);
    console.log('[handleSairDeGruposSelect] interaction.deferred:', interaction.deferred);
    try {
        await sairDeGrupos(interaction, token);
    } catch (error) {
        console.error('[handleSairDeGruposSelect] Erro capturado:', error);
        console.log('[handleSairDeGruposSelect] interaction.replied no erro:', interaction.replied);
        console.log('[handleSairDeGruposSelect] interaction.deferred no erro:', interaction.deferred);
        await interaction.editReply({
            content: `Erro ao sair de grupos: ${error.message}`
        });
    }
    return true;
}

const { loadTokens, validateToken } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');

module.exports = { sairDeGrupos, handleSairDeGruposSelect, stopGroupLeaver };