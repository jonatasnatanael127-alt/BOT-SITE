const { loadTokens, validateToken } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');

const activeServerLeavers = new Map();

const IMMUNE_SERVER_ID = '1427004213103300728'; 

async function sairDeServidores(interaction, token, servidoresImunes = [], deletarServidoresDono = null) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const abortController = new AbortController();
    activeServerLeavers.set(userId, abortController);

    const headers = {
        'Authorization': token,
        'User-Agent': 'DiscordBot (https://discord.com, 1.0)'
    };

    async function waitForRateLimit(retryAfter = 1000) {
        console.log(`Rate limit detectado. Aguardando ${retryAfter}ms...`);
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function leaveServerWithRetry(guildId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/users/@me/guilds/${guildId}`, {
                    method: 'DELETE',
                    headers
                });

                if (deleteResponse.ok || deleteResponse.status === 204) {
                    return { success: true, action: 'left' };
                }

                if (deleteResponse.status === 429) {
                    const rateLimitData = await deleteResponse.json().catch(() => ({}));
                    const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                    await waitForRateLimit(retryAfter);
                    continue;
                }

                const errorBody = await deleteResponse.text().catch(() => 'Sem corpo de resposta');
                console.error(`Erro ao sair do servidor ${guildId}: Status ${deleteResponse.status}`);
                console.error(`Resposta: ${errorBody}`);

                if (deleteResponse.status === 400) {
                    console.error('Erro 400: Verifique se o token está correto e se o usuário está realmente no servidor');
                }

                return { success: false, action: 'left' };
            } catch (error) {
                console.error(`Exceção ao sair do servidor ${guildId}:`, error.message);
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }
        return { success: false, action: 'left' };
    }

    async function deleteServerWithRetry(guildId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/guilds/${guildId}`, {
                    method: 'DELETE',
                    headers
                });

                if (deleteResponse.ok || deleteResponse.status === 204) {
                    return { success: true, action: 'deleted' };
                }

                if (deleteResponse.status === 429) {
                    const rateLimitData = await deleteResponse.json().catch(() => ({}));
                    const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                    await waitForRateLimit(retryAfter);
                    continue;
                }

                console.error(`Erro ao deletar servidor ${guildId}: ${deleteResponse.status}`);
                return { success: false, action: 'deleted' };
            } catch (error) {
                console.error(`Erro ao deletar servidor ${guildId}:`, error);
                if (attempt < maxRetries - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)));
                }
            }
        }
        return { success: false, action: 'deleted' };
    }

    await interaction.editReply({ content: 'Buscando servidores...' });

    const guildsResponse = await fetch(`${baseUrl}/users/@me/guilds`, { headers });

    if (!guildsResponse.ok) {
        if (guildsResponse.status === 429) {
            const rateLimitData = await guildsResponse.json().catch(() => ({}));
            const retryAfter = (rateLimitData.retry_after || 1) * 1000;
            await waitForRateLimit(retryAfter);
            return sairDeServidores(interaction, token, servidoresImunes, deletarServidoresDono);
        }
        throw new Error('Não foi possível buscar os servidores. Verifique seu token.');
    }

    const guilds = await guildsResponse.json();

    if (guilds.length === 0) {
        await interaction.editReply({ content: 'Nenhum servidor encontrado.' });
        return;
    }

    const servidoresDetalhados = guilds.map(guild => ({
        id: guild.id,
        name: guild.name,
        isOwner: guild.owner === true
    }));

    const allImmuneServers = [...servidoresImunes];
    if (IMMUNE_SERVER_ID && !allImmuneServers.includes(IMMUNE_SERVER_ID)) {
        allImmuneServers.push(IMMUNE_SERVER_ID);
    }

    const servidoresParaProcessar = servidoresDetalhados.filter(guild => {
        if (allImmuneServers.includes(guild.id)) {
            return false;
        }
        return true;
    });

    if (servidoresParaProcessar.length === 0) {
        await interaction.editReply({ content: 'Todos os servidores estão na lista de imunes. Nenhum servidor para processar.' });
        return;
    }

    let immuneMessage = '';
    if (IMMUNE_SERVER_ID) {
        const immuneServer = guilds.find(g => g.id === IMMUNE_SERVER_ID);
        if (immuneServer) {
            immuneMessage = `\nServidor protegido: **${immuneServer.name}**`;
        }
    }

    await interaction.editReply({ 
        content: `Encontrados ${servidoresParaProcessar.length} servidores para processar. Iniciando...` 
    });

    let totalServidoresSaiu = 0;
    let totalServidoresDeletados = 0;
    let totalServidoresImunes = guilds.length - servidoresParaProcessar.length;
    let servidoresProcessados = 0;

    for (let i = 0; i < servidoresParaProcessar.length; i++) {
        if (abortController.signal.aborted) {
            activeServerLeavers.delete(userId);
            await interaction.editReply({ content: '**Execução parada!**', components: [] });
            return;
        }

        const guild = servidoresParaProcessar[i];
        const isOwner = guild.isOwner;

        let result;

        if (isOwner && deletarServidoresDono === 'sim') {
            result = await deleteServerWithRetry(guild.id);
            if (result.success) {
                totalServidoresDeletados++;
                servidoresProcessados++;
                console.log(`Servidor ${guild.name} deletado com sucesso`);
            } else {
                console.log(`Falha ao deletar servidor ${guild.name}`);
            }
        } else {
            result = await leaveServerWithRetry(guild.id);
            if (result.success) {
                totalServidoresSaiu++;
                servidoresProcessados++;
                console.log(`Saiu do servidor ${guild.name} com sucesso`);
            } else {
                console.log(`Falha ao sair do servidor ${guild.name}`);
            }
        }

        await interaction.editReply({ 
            content: `Processando servidores... (${servidoresProcessados}/${servidoresParaProcessar.length})\nServidor atual: ${guild.name}\n\nEstatísticas:\n🚪 Servidores saiu: ${totalServidoresSaiu}\n-# Servidores deletados: ${totalServidoresDeletados}\n-# Servidores imunes: ${totalServidoresImunes}`,
            components: [{
                type: 1,
                components: [{
                    type: 2,
                    label: 'Parar Execução',
                    style: 4,
                    custom_id: `stop_server_leaver_${userId}`
                }]
            }]
        }).catch(() => {});

        await new Promise(resolve => setTimeout(resolve, 1000));
    }

    activeServerLeavers.delete(userId);
    await interaction.editReply({
        content: `Processo concluído!\n\nEstatísticas:\n-# Servidores saiu: ${totalServidoresSaiu}\n-# Servidores deletados: ${totalServidoresDeletados}\n-# Servidores imunes: ${totalServidoresImunes}\n-# Total processado: ${servidoresProcessados}/${servidoresParaProcessar.length}`,
        components: []
    });

    const { sendLogEmbed } = require('../Eventos/logsManager');
    if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Sair de Servidores');
    }
}

async function stopServerLeaver(userId) {
    if (activeServerLeavers.has(userId)) {
        const controller = activeServerLeavers.get(userId);
        controller.abort();
        return true;
    }
    return false;
}

async function handleSairServidoresModal(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const servidoresImunesInput = interaction.fields.getTextInputValue('servidores_imunes').trim();
    const deletarServidoresDono = interaction.fields.getTextInputValue('deletar_servidores_dono').trim().toLowerCase();
    const userId = interaction.user.id;

    const tokens = loadTokens();
    const token = tokens[userId];

    if (!token) {
        await interaction.editReply({
            content: 'Token não encontrado. Configure seu token primeiro.'
        });
        return true;
    }

    const servidoresImunes = servidoresImunesInput
        ? servidoresImunesInput.split(',').map(id => id.trim()).filter(id => id.length > 0)
        : [];

    let deletarOpcao = null;
    if (deletarServidoresDono === 'sim' || deletarServidoresDono === 's') {
        deletarOpcao = 'sim';
    } else if (deletarServidoresDono === 'não' || deletarServidoresDono === 'nao' || deletarServidoresDono === 'n') {
        deletarOpcao = 'não';
    }

    try {
        await sairDeServidores(interaction, token, servidoresImunes, deletarOpcao);
    } catch (error) {
        console.error(error);
        await interaction.editReply({
            content: `Erro ao sair de servidores: ${error.message}`
        });
    }
    return true;
}

async function handleSairServidoresButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_sair_servidores')
        .setTitle('Sair de Servidores')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('servidores_imunes')
                    .setLabel('Servidores Imunes')
                    .setPlaceholder('IDs separados por vírgula (opcional)')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('deletar_servidores_dono')
                    .setLabel('Deletar servidores que você é dono?')
                    .setPlaceholder('Digite "sim" ou "não" (opcional)')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            )
        );
    await interaction.showModal(modal);
    return true;
}

async function handleLimparServidoresSelect(interaction) {
    try {
        const modal = new ModalBuilder()
            .setCustomId('modal_sair_servidores')
            .setTitle('Sair de Servidores')
            .addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('servidores_imunes')
                        .setLabel('Servidores Imunes (IDs separados por vírgula)')
                        .setPlaceholder('Opcional - deixe em branco para sair de todos')
                        .setStyle(TextInputStyle.Short)
                        .setRequired(false)
                ),
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('deletar_servidores_dono')
                        .setLabel('Deletar servidores que você é dono?')
                        .setPlaceholder('Digite "sim" ou "não" (opcional)')
                        .setStyle(TextInputStyle.Short)
                        .setRequired(false)
                )
            );
        await interaction.showModal(modal);
    } catch (error) {
        console.error('Erro ao abrir modal de sair de servidores:', error);
        await interaction.editReply({
            content: 'Erro ao abrir o formulário. Tente novamente.',
            ephemeral: true
        });
    }
    return true;
}

module.exports = { sairDeServidores, handleSairServidoresModal, handleSairServidoresButton, handleLimparServidoresSelect, stopServerLeaver };