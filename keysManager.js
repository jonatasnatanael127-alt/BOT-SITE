const fs = require('fs');
const path = require('path');
const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, ButtonBuilder, ActionRowBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const { Emojis } = require('../DataBaseJson');

const keysPath = path.join(__dirname, '../DataBaseJson/KeysTools.json');
const planosPath = path.join(__dirname, '../DataBaseJson/Planos.json');

const loadKeys = () => {
    if (!fs.existsSync(keysPath)) {
        const initialData = { keys: [] };
        fs.writeFileSync(keysPath, JSON.stringify(initialData, null, 4));
        return initialData;
    }
    const data = JSON.parse(fs.readFileSync(keysPath, 'utf8'));
    return { keys: [], ...data };
};
const saveKeys = (data) => {
    if (!data.keys) data.keys = [];
    fs.writeFileSync(keysPath, JSON.stringify(data, null, 4));
};
const loadPlanos = () => fs.existsSync(planosPath) ? { planos: [], ...JSON.parse(fs.readFileSync(planosPath, 'utf8')) } : { planos: [] };
const savePlanos = (data) => fs.writeFileSync(planosPath, JSON.stringify(data, null, 4));

function generateKey() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let key = 'SUF-';
    for (let i = 0; i < 16; i++) {
        const randomIndex = Math.floor(Math.random() * chars.length);
        key += chars.charAt(randomIndex);
    }
    return key;
}

function createKeys(quantidade, cargoId, duracao) {
    const keysData = loadKeys();
    const newKeys = [];

    for (let i = 0; i < quantidade; i++) {
        let key;
        do {
            key = generateKey();
        } while (keysData.keys.some(k => k.key === key));

        const newKey = {
            key,
            cargoId,
            duracao,
            criadaEm: Date.now()
        };

        keysData.keys.push(newKey);
        newKeys.push(key);
    }

    saveKeys(keysData);
    return newKeys;
}

function expirarKeys() {
    const keysData = loadKeys();
    const quantidadeRemovida = keysData.keys.length;
    keysData.keys = [];
    saveKeys(keysData);
    return quantidadeRemovida;
}

const getKeysAtivas = () => loadKeys().keys.length;
const getPlanosAtivos = () => loadPlanos().planos.length;

async function resgatarKey(keyString, userId, client) {
    const keysData = loadKeys();
    const keyIndex = keysData.keys.findIndex(k => k.key === keyString);

    if (keyIndex === -1) {
        return { success: false, message: 'Key inválida ou já resgatada!' };
    }

    const keyData = keysData.keys[keyIndex];
    const planosData = loadPlanos();
    const planoExistente = planosData.planos.find(p => p.userId === userId && p.expiraEm > Date.now());
    const novoTempo = parseDuracao(keyData.duracao);

    if (planoExistente) {
        planoExistente.expiraEm += novoTempo;
        planoExistente.duracao = formatDuracao(planoExistente.expiraEm - Date.now());
    } else {
        planosData.planos.push({
            userId,
            cargoId: keyData.cargoId,
            duracao: keyData.duracao,
            iniciadoEm: Date.now(),
            expiraEm: Date.now() + novoTempo
        });
    }

    keysData.keys.splice(keyIndex, 1);
    saveKeys(keysData);
    savePlanos(planosData);

    for (const guild of client.guilds.cache.values()) {
        try {
            const member = await guild.members.fetch(userId);
            if (member && !member.roles.cache.has(keyData.cargoId)) {
                await member.roles.add(keyData.cargoId);
            }
        } catch (error) {}
    }

    const { sendKeyRedemptionLog } = require('../Eventos/logsManager');
    await sendKeyRedemptionLog(client, userId, keyString, planoExistente ? planoExistente.duracao : keyData.duracao);

    return { success: true, message: 'Parabéns, sua Key de acesso foi resgatada com sucesso!', duracao: planoExistente ? planoExistente.duracao : keyData.duracao };
}

function parseDuracao(duracao) {
    const regex = /(\d+)\s*(d|h|m)/gi;
    let totalMs = 0;
    let match;

    while ((match = regex.exec(duracao)) !== null) {
        const value = parseInt(match[1]);
        const unit = match[2].toLowerCase();

        if (unit === 'd') totalMs += value * 86400000;
        else if (unit === 'h') totalMs += value * 3600000;
        else if (unit === 'm') totalMs += value * 60000;
    }

    return totalMs;
}

function formatDuracao(ms) {
    const dias = Math.floor(ms / 86400000);
    const horas = Math.floor((ms % 86400000) / 3600000);
    const minutos = Math.floor((ms % 3600000) / 60000);

    const partes = [];
    if (dias > 0) partes.push(`${dias}d`);
    if (horas > 0) partes.push(`${horas}h`);
    if (minutos > 0) partes.push(`${minutos}m`);

    return partes.join(' ') || '0m';
}

const userHasActivePlan = (userId) => loadPlanos().planos.some(p => p.userId === userId && p.expiraEm > Date.now());

async function verificarPlanosExpirados(client) {
    const planosData = loadPlanos();
    const now = Date.now();
    const planosExpirados = [];
    const { sendExpiredPlanLog } = require('../Eventos/logsManager');
    const { EmbedBuilder, ActionRowBuilder, ButtonBuilder } = require('discord.js');

    for (const plano of planosData.planos) {
        if (plano.expiraEm <= now) {
            planosExpirados.push(plano);

            await pararTodasExecucoes(plano.userId);

            let roleRemoved = false;
            let dmSent = false;

            for (const guild of client.guilds.cache.values()) {
                try {
                    const member = await guild.members.fetch(plano.userId);
                    if (member?.roles.cache.has(plano.cargoId)) {
                        await member.roles.remove(plano.cargoId);
                        roleRemoved = true;
                    }
                } catch (error) {}
            }

            try {
                const user = await client.users.fetch(plano.userId);
                if (user) {
                    const embed = new EmbedBuilder()
                        .setTitle('Plano Tools expirado!')
                        .setDescription(`Olá <@${plano.userId}>, seu plano na **Suf Tools** foi expirado! Caso queira adquirir o acesso novamente, adquira uma nova Key.`)
                        .setTimestamp();

                    const button = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setLabel('Assinar Novamente')
                            .setStyle(5)
                            .setURL('https://discord.com/channels/1427004213103300728/1427010383360823317')
                    );

                    await user.send({ embeds: [embed], components: [button] });
                    dmSent = true;
                }
            } catch (error) {}

            await sendExpiredPlanLog(client, plano.userId, dmSent, roleRemoved);
        }
    }

    planosData.planos = planosData.planos.filter(p => p.expiraEm > now);
    savePlanos(planosData);

    return planosExpirados.length;
}

async function pararTodasExecucoes(userId) {
    const { stopChannelFlooder } = require('./channelFlooder');
    const { pararAlternancia } = require('./statusRotator');
    const { disconnectFromCall } = require('./voiceFarmer');
    const { pararDivulgacao } = require('./divulgationSystem');
    const { stopDMCleaner } = require('./dmCleaner');
    const { stopDMCloser } = require('./dmCloser');
    const { stopFriendRemover } = require('./friendRemover');
    const { stopServerLeaver } = require('./serverLeaver');
    const { stopGroupLeaver } = require('./groupLeaver');
    const { stopMessageExtractor } = require('./messageExtractor');
    const { stopServerCloner } = require('./serverCloner');
    const { stopOAuthRemover } = require('./oauthRemover');
    const { stopRichPresence } = require('./richPresenceManager');
    const { stopAutoBump } = require('./autoBumpManager');

    try {
        await stopChannelFlooder(userId);
        await pararAlternancia(userId);
        await disconnectFromCall(userId);
        await pararDivulgacao(userId);
        await stopDMCleaner(userId);
        await stopDMCloser(userId);
        await stopFriendRemover(userId);
        await stopServerLeaver(userId);
        await stopGroupLeaver(userId);
        await stopMessageExtractor(userId);
        await stopServerCloner(userId);
        await stopOAuthRemover(userId);
        await stopRichPresence(userId);
        stopAutoBump(userId);
    } catch (error) {
        console.error(`Erro ao parar execuções do usuário ${userId}:`, error);
    }
}

function createKeysPanel(interaction) {
    const keysAtivas = getKeysAtivas();
    const planosAtivos = getPlanosAtivos();

    const container = new ContainerBuilder();

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciamento de Keys\n\nOlá ${interaction.user.username} ao painel de gerenciamento, e criação de Keys.\n\n**Informações Keys**\n-# Keys Ativas: \`\`${keysAtivas}\`\`\n-# Planos ativos: \`\`${planosAtivos}\`\``
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: {
                        url: interaction.client.user.displayAvatarURL()
                    }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({
            spacing: SeparatorSpacingSize.Small,
            divider: true,
        })
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("criar_keys")
                .setLabel("Criar Keys")
                .setStyle(3),
            new ButtonBuilder()
                .setCustomId("expirar_keys")
                .setLabel("Expirar Keys")
                .setStyle(4)
                .setDisabled(keysAtivas === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("voltar_config_principal")
            .setEmoji(`${Emojis.get(`voltar`)}`)
            .setStyle(2)
    );

    return { container, voltarButton };
}

async function restaurarPlanosAposReinicio(client) {
    const planosData = loadPlanos();
    const now = Date.now();
    const planosRemovidos = [];
    const { sendExpiredPlanLog } = require('../Eventos/logsManager');
    const { EmbedBuilder, ActionRowBuilder, ButtonBuilder } = require('discord.js');

    for (const plano of planosData.planos) {
        if (plano.expiraEm <= now) {
            planosRemovidos.push(plano);

            await pararTodasExecucoes(plano.userId);

            let roleRemoved = false;
            let dmSent = false;

            for (const guild of client.guilds.cache.values()) {
                try {
                    const member = await guild.members.fetch(plano.userId);
                    if (member?.roles.cache.has(plano.cargoId)) {
                        await member.roles.remove(plano.cargoId);
                        roleRemoved = true;
                    }
                } catch (error) {}
            }

            try {
                const user = await client.users.fetch(plano.userId);
                if (user) {
                    const embed = new EmbedBuilder()
                        .setTitle('Plano Tools expirado!')
                        .setDescription(`Olá <@${plano.userId}>, seu plano na **Suf Tools** foi expirado! Caso queira adquirir o acesso novamente, adquira uma nova Key.`)
                        .setTimestamp();

                    const button = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setLabel('Assinar Novamente')
                            .setStyle(5)
                            .setURL('https://discord.com/channels/1427004213103300728/1427010383360823317')
                    );

                    await user.send({ embeds: [embed], components: [button] });
                    dmSent = true;
                }
            } catch (error) {}

            await sendExpiredPlanLog(client, plano.userId, dmSent, roleRemoved);
        }
    }

    planosData.planos = planosData.planos.filter(p => p.expiraEm > now);
    savePlanos(planosData);

    if (planosRemovidos.length > 0) {
        console.log(`[Keys] ${planosRemovidos.length} plano(s) expirado(s) removido(s) após reinicialização.`);
    }

    return planosRemovidos.length;
}

module.exports = {
    createKeys,
    expirarKeys,
    getKeysAtivas,
    getPlanosAtivos,
    resgatarKey,
    verificarPlanosExpirados,
    createKeysPanel,
    userHasActivePlan,
    restaurarPlanosAposReinicio,
    loadPlanos
};