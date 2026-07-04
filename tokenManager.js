
const fs = require('fs');
const path = require('path');
const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const { DivulgationServer } = require('./divulgationServer');

const tokensPath = path.join(__dirname, '../DataBaseJson/tokens.json');
let tokensCache = null;

function loadTokens() {
    if (tokensCache !== null) {
        return tokensCache;
    }
    
    if (fs.existsSync(tokensPath)) {
        tokensCache = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
        return tokensCache;
    }
    return {};
}

function saveTokens(tokens) {
    const dir = path.dirname(tokensPath);
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    tokensCache = tokens;
    fs.writeFileSync(tokensPath, JSON.stringify(tokens, null, 2));
}

async function validateToken(token, removeIfInvalid = false, userId = null) {
    try {
        const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));
        const response = await fetch('https://discord.com/api/v10/users/@me', {
            headers: {
                'Authorization': token
            }
        });
        
        if (!response.ok && removeIfInvalid && userId) {
            removeToken(userId);
        }
        
        return response.ok;
    } catch (error) {
        if (removeIfInvalid && userId) {
            removeToken(userId);
        }
        return false;
    }
}

function getToken(userId) {
    const tokens = loadTokens();
    return tokens[userId] || null;
}

async function handlePainelTokenModal(interaction) {
    await interaction.deferUpdate();

    const token = interaction.fields.getTextInputValue('user_token');
    const userId = interaction.user.id;

    let isValid = false;
    try {
        isValid = await Promise.race([
            validateToken(token),
            new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))
        ]);
    } catch (error) {
        await interaction.followUp({
            content: 'Erro ao validar token. Tente novamente.',
            ephemeral: true
        });
        return false;
    }

    if (!isValid) {
        await interaction.followUp({
            content: 'Token inválido. Por favor, verifique e tente novamente.',
            ephemeral: true
        });
        return false;
    }

    const tokens = loadTokens();
    tokens[userId] = token;
    saveTokens(tokens);

    await DivulgationServer(token, interaction.user);

    const { createMainPanel } = require('../commands/painel');
    const { loadPlanos } = require('./keysManager');
    const { MessageFlags } = require('discord.js');
    
    const planosData = loadPlanos();
    const planoAtivo = planosData.planos.find(p => p.userId === userId && p.expiraEm > Date.now());
    
    const container = createMainPanel(interaction, true, planoAtivo);

    await interaction.editReply({
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    await interaction.followUp({
        content: 'Token configurado com sucesso!',
        ephemeral: true
    });

    return true;
}

async function handlePainelTokenButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_painel_token')
        .setTitle('Configurar Token')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('user_token')
                    .setLabel('Insira seu token de usuário')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            )
        );
    await interaction.showModal(modal);
    return true;
}

function removeToken(userId) {
    const tokens = loadTokens();
    if (tokens[userId]) {
        delete tokens[userId];
        saveTokens(tokens);
        return true;
    }
    return false;
}

module.exports = {
    loadTokens,
    saveTokens,
    validateToken,
    getToken,
    removeToken,
    handlePainelTokenModal,
    handlePainelTokenButton
};

