const { validateToken } = require('./tokenManager');
const activeFriendRemovers = new Map();

async function removerAmizades(interaction, token) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const tokenIsValid = await validateToken(token, true, userId);
    if (!tokenIsValid) {
        await interaction.editReply({ content: "Ops! Parece que seu token está inválido.\n-# Volte ao painel do suf Tools, e coloque um novo token." });
        return;
    }

    const abortController = new AbortController();
    activeFriendRemovers.set(userId, abortController);

    const headers = {
        'Authorization': token
    };

    async function waitForRateLimit(retryAfter = 1000) {
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function removeFriendWithRetry(userId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/users/@me/relationships/${userId}`, {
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

    await interaction.editReply({ content: 'Buscando amizades...' });

    let relationshipsResponse;
    try {
        relationshipsResponse = await fetch(`${baseUrl}/users/@me/relationships`, { headers });
    } catch (error) {
        throw new Error('Erro de conexão ao buscar amizades. Tente novamente.');
    }

    if (!relationshipsResponse.ok) {
        if (relationshipsResponse.status === 429) {
            const rateLimitData = await relationshipsResponse.json().catch(() => ({}));
            const retryAfter = (rateLimitData.retry_after || 1) * 1000;
            await waitForRateLimit(retryAfter);
            return removerAmizades(interaction, token);
        }
        if (relationshipsResponse.status === 401 || relationshipsResponse.status === 403) {
            throw new Error('Token inválido ou sem permissão. Configure um token válido.');
        }
        throw new Error(`Erro ao buscar amizades (${relationshipsResponse.status}). Verifique seu token.`);
    }

    const relationships = await relationshipsResponse.json();
    const friends = relationships.filter(r => r.type === 1);

    if (friends.length === 0) {
        await interaction.editReply({ content: 'Nenhuma amizade encontrada para remover.' });
        return;
    }

    await interaction.editReply({ content: `Limpando Amizades...\n\nTotal de amizades: ${friends.length}` });

    let totalAmizadesRemovidas = 0;

    for (let i = 0; i < friends.length; i++) {
        if (abortController.signal.aborted) {
            activeFriendRemovers.delete(userId);
            await interaction.editReply({ content: 'Execução parada!', components: [] });
            return;
        }

        const friend = friends[i];
        const friendName = friend.user?.username || 'Desconhecido';

        await interaction.editReply({ 
            content: `Limpando Amizades...\n\nTotal de amizades: ${friends.length}\nAmizade atual: ${friendName}`,
            components: [{
                type: 1,
                components: [{
                    type: 2,
                    label: 'Parar Execução',
                    style: 4,
                    custom_id: `stop_friend_remover_${userId}`
                }]
            }]
        }).catch(() => {});

        const success = await removeFriendWithRetry(friend.id);

        if (success) {
            totalAmizadesRemovidas++;
        }

        await new Promise(resolve => setTimeout(resolve, 800));
    }

    activeFriendRemovers.delete(userId);
    await interaction.editReply({
        content: `Remoção concluída!\n\nAmizades removidas: ${totalAmizadesRemovidas}\nTotal de amizades: ${friends.length}`,
        components: []
    });

    const { sendLogEmbed } = require('../Eventos/logsManager');
    if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Remover Amigos');
    }
}

async function stopFriendRemover(userId) {
    if (activeFriendRemovers.has(userId)) {
        const controller = activeFriendRemovers.get(userId);
        controller.abort();
        return true;
    }
    return false;
}

async function handleRemoverAmizadesSelect(interaction, token) {
    try {
        await removerAmizades(interaction, token);
    } catch (error) {
        console.error(error);
        await interaction.editReply({
            content: `Erro ao remover amizades: ${error.message}`
        });
    }
    return true;
}

module.exports = { removerAmizades, handleRemoverAmizadesSelect, stopFriendRemover };

