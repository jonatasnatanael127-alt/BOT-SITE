
const { loadTokens } = require('./tokenManager');
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');

const activeServerCleaners = new Map();

async function limparServidores(interaction, token, servidoresParaLimpar = []) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const abortController = new AbortController();
    activeServerCleaners.set(userId, abortController);

    const headers = {
        'Authorization': token,
        'Content-Type': 'application/json'
    };

    async function waitForRateLimit(retryAfter = 1000) {
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function deleteMessageWithRetry(channelId, messageId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/channels/${channelId}/messages/${messageId}`, {
                    method: 'DELETE',
                    headers,
                    signal: abortController.signal
                });

                if (deleteResponse.ok || deleteResponse.status === 204) {
                    return true;
                }

                if (deleteResponse.status === 429) {
                    const retryData = await deleteResponse.json();
                    await waitForRateLimit((retryData.retry_after || 1) * 1000);
                    continue;
                }

                if (deleteResponse.status === 403 || deleteResponse.status === 404) {
                    return false;
                }

                return false;
            } catch (error) {
                if (error.name === 'AbortError') throw error;
                if (attempt === maxRetries - 1) {
                    return false;
                }
                await waitForRateLimit(500);
            }
        }
        return false;
    }

    const meResponse = await fetch(`${baseUrl}/users/@me`, { headers });
    if (!meResponse.ok) {
        throw new Error('Token inválido ou sem permissão.');
    }
    const me = await meResponse.json();
    const myId = me.id;

    const guildsResponse = await fetch(`${baseUrl}/users/@me/guilds`, { headers });
    if (!guildsResponse.ok) {
        throw new Error('Não foi possível buscar os servidores.');
    }

    const allGuilds = await guildsResponse.json();
    let guildsToProccess;

    if (servidoresParaLimpar.length > 0) {
        guildsToProccess = allGuilds.filter(guild => servidoresParaLimpar.includes(guild.id));

        if (guildsToProccess.length === 0) {
            await interaction.editReply({
                content: 'Nenhum servidor encontrado com os IDs fornecidos.'
            });
            return;
        }
    } else {
        guildsToProccess = allGuilds;
    }

    await interaction.editReply({
        content: `Limpeza iniciada\n\nTotal de servidores para limpar: ${guildsToProccess.length}\nPreparando...`
    });

    let totalMensagensApagadas = 0;
    let servidoresProcessados = 0;

    for (const guild of guildsToProccess) {
        if (abortController.signal.aborted) {
            activeServerCleaners.delete(userId);
            await interaction.editReply({ content: '**Execução parada!**', components: [] });
            return;
        }

        try {
            await interaction.editReply({
                content: `Servidor: ${guild.name}\n\nServidor ${servidoresProcessados + 1}/${guildsToProccess.length}\nMensagens apagadas: ${totalMensagensApagadas}\nBuscando mensagens...`,
                components: [{
                    type: 1,
                    components: [{
                        type: 2,
                        label: 'Parar Execução',
                        style: 4,
                        custom_id: `stop_server_cleaner_${userId}`
                    }]
                }]
            });

            let mensagensDoServidor = 0;
            let offset = 0;
            let hasMoreMessages = true;

            while (hasMoreMessages) {
                if (abortController.signal.aborted) {
                    throw new Error('Aborted');
                }

                const searchUrl = `${baseUrl}/guilds/${guild.id}/messages/search?author_id=${myId}&include_nsfw=true&offset=${offset}`;

                const searchResponse = await fetch(searchUrl, { headers, signal: abortController.signal });

                if (!searchResponse.ok) {
                    if (searchResponse.status === 429) {
                        const retryData = await searchResponse.json();
                        await waitForRateLimit((retryData.retry_after || 1) * 1000);
                        continue;
                    }
                    if (searchResponse.status === 403) {
                        break;
                    }
                    break;
                }

                const searchData = await searchResponse.json();

                if (!searchData.messages || searchData.messages.length === 0) {
                    hasMoreMessages = false;
                    break;
                }

                for (const messageGroup of searchData.messages) {
                    for (const message of messageGroup) {
                        if (abortController.signal.aborted) {
                            throw new Error('Aborted');
                        }

                        if (message.author.id === myId) {
                            const deleted = await deleteMessageWithRetry(message.channel_id, message.id);
                            if (deleted) {
                                mensagensDoServidor++;
                                totalMensagensApagadas++;

                                if (totalMensagensApagadas % 5 === 0) {
                                    await interaction.editReply({
                                        content: `Servidor: ${guild.name}\n\nServidor ${servidoresProcessados + 1}/${guildsToProccess.length}\nMensagens apagadas: ${totalMensagensApagadas}\nLimpando...`,
                                        components: [{
                                            type: 1,
                                            components: [{
                                                type: 2,
                                                label: 'Parar Execução',
                                                style: 4,
                                                custom_id: `stop_server_cleaner_${userId}`
                                            }]
                                        }]
                                    }).catch(() => {});
                                }
                            }
                            await waitForRateLimit(600);
                        }
                    }
                }

                offset += 25;

                if (searchData.messages.length < 25) {
                    hasMoreMessages = false;
                }

                await waitForRateLimit(1000);
            }

            servidoresProcessados++;

            await interaction.editReply({
                content: `Servidor limpo: ${guild.name}\n\nProgresso: ${servidoresProcessados}/${guildsToProccess.length}\nTotal de mensagens apagadas: ${totalMensagensApagadas}\nMensagens neste servidor: ${mensagensDoServidor}`,
                components: [{
                    type: 1,
                    components: [{
                        type: 2,
                        label: 'Parar Execução',
                        style: 4,
                        custom_id: `stop_server_cleaner_${userId}`
                    }]
                }]
            }).catch(() => {});

            await waitForRateLimit(2000);

        } catch (error) {
            if (error.message === 'Aborted' || error.name === 'AbortError') {
                activeServerCleaners.delete(userId);
                await interaction.editReply({ content: '**Execução parada!**', components: [] });
                return;
            }
            servidoresProcessados++;
            continue;
        }
    }

    activeServerCleaners.delete(userId);
    await interaction.editReply({
        content: `Limpeza concluída!\n\nMensagens apagadas: ${totalMensagensApagadas}\nServidores processados: ${servidoresProcessados}/${guildsToProccess.length}`,
        components: []
    });
}

async function stopServerCleaner(userId) {
    if (activeServerCleaners.has(userId)) {
        const controller = activeServerCleaners.get(userId);
        controller.abort();
        return true;
    }
    return false;
}

async function handleLimparMensagensServidoresModal(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const servidoresIdsInput = interaction.fields.getTextInputValue('servidores_ids').trim();
    const userId = interaction.user.id;

    const tokens = loadTokens();
    const token = tokens[userId];

    if (!token) {
        await interaction.editReply({
            content: 'Token não encontrado. Configure seu token primeiro.'
        });
        return true;
    }

    const { validateToken } = require('./tokenManager');
    const isValid = await validateToken(token, true, userId);

    if (!isValid) {
        await interaction.editReply({
            content: 'Token inválido ou expirado. Configure um novo token.'
        });
        return true;
    }

    const servidoresParaLimpar = servidoresIdsInput
        ? servidoresIdsInput.split(',').map(id => id.trim()).filter(id => id.length > 0)
        : [];

    try {
        await interaction.editReply({
            content: '**Iniciando limpeza de mensagens...**'
        });

        await limparServidores(interaction, token, servidoresParaLimpar);
    } catch (error) {
        await interaction.editReply({
            content: `Erro ao limpar mensagens: ${error.message}`
        });
    }
    return true;
}

async function handleLimparMensagensServidoresSelect(interaction) {
    try {
        const modal = new ModalBuilder()
            .setCustomId('modal_limpar_mensagens_servidores')
            .setTitle('Limpar Mensagens de Servidores')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('servidores_ids')
                        .setLabel('IDs dos servidores (separados por vírgula)')
                        .setPlaceholder('Deixe em branco para limpar todos os servidores')
                        .setStyle(TextInputStyle.Paragraph)
                        .setRequired(false)
                )
            );
        await interaction.showModal(modal);
    } catch (error) {
        await interaction.reply({
            content: 'Erro ao abrir o formulário. Tente novamente.',
            ephemeral: true
        });
    }
    return true;
}

module.exports = { limparServidores, handleLimparMensagensServidoresModal, handleLimparMensagensServidoresSelect, stopServerCleaner, activeServerCleaners };
