
const fs = require('fs');
const path = require('path');
const { 
    ContainerBuilder, 
    SectionBuilder, 
    TextDisplayBuilder, 
    ActionRowBuilder, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder,
    ButtonBuilder,
    MessageFlags,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const { Emojis } = require('../DataBaseJson');

const logsConfigPath = path.join(__dirname, '../DataBaseJson/logs.json');
let logsConfigCache = null;

function loadLogsConfig() {
    if (logsConfigCache !== null) {
        return logsConfigCache;
    }
    
    if (fs.existsSync(logsConfigPath)) {
        logsConfigCache = JSON.parse(fs.readFileSync(logsConfigPath, 'utf8'));
        return logsConfigCache;
    }
    return {
        logsNotificacoes: null,
        logsResgateKey: null,
        logsPlanosExpirados: null
    };
}

function saveLogsConfig(config) {
    logsConfigCache = config;
    fs.writeFileSync(logsConfigPath, JSON.stringify(config));
}

function setLogChannel(logType, channelId) {
    const config = loadLogsConfig();
    config[logType] = channelId;
    saveLogsConfig(config);
}

function getLogChannel(logType) {
    const config = loadLogsConfig();
    return config[logType];
}

function createLogsPanel(interaction) {
    const config = loadLogsConfig();
    
    const container = new ContainerBuilder();

    const notificacoesStatus = config.logsNotificacoes ? `<#${config.logsNotificacoes}>` : '``Não configurado``';
    const resgateKeyStatus = config.logsResgateKey ? `<#${config.logsResgateKey}>` : '``Não configurado``';
    const planosExpiradosStatus = config.logsPlanosExpirados ? `<#${config.logsPlanosExpirados}>` : '``Não configurado``';

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciar Logs`
                })
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `**Log Notificações:** ${notificacoesStatus}\n**Log Resgate Key:** ${resgateKeyStatus}\n**Log Planos Expirados:** ${planosExpiradosStatus}`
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

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('select_log_config')
        .setPlaceholder('Selecione uma log para configurar')
        .addOptions(
            new StringSelectMenuOptionBuilder()
                .setLabel('Log Notificações')
                .setValue('logsNotificacoes')
                .setDescription('Configurar canal de notificações de execução'),
            new StringSelectMenuOptionBuilder()
                .setLabel('Log Resgate Key')
                .setValue('logsResgateKey')
                .setDescription('Configurar canal de resgate de keys'),
            new StringSelectMenuOptionBuilder()
                .setLabel('Log Planos Expirados')
                .setValue('logsPlanosExpirados')
                .setDescription('Configurar canal de planos expirados')
        );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(selectMenu)
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_config_principal')
            .setEmoji(`${Emojis.get(`voltar`)}`)
            .setStyle(2)
    );

    return { container, voltarButton };
}

async function handleLogsConfigSelect(interaction) {
    const logType = interaction.values[0];
    
    let logLabel = '';
    if (logType === 'logsNotificacoes') logLabel = 'Log Notificações';
    else if (logType === 'logsResgateKey') logLabel = 'Log Resgate Key';
    else if (logType === 'logsPlanosExpirados') logLabel = 'Log Planos Expirados';

    const modal = new ModalBuilder()
        .setCustomId(`modal_log_config_${logType}`)
        .setTitle(`Configurar ${logLabel}`);

    const channelInput = new TextInputBuilder()
        .setCustomId('channel_id')
        .setLabel('ID do Canal')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Digite o ID do canal')
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(channelInput)
    );
    
    try {
        await interaction.showModal(modal);
        return true;
    } catch (error) {
        await interaction.reply({
            content: `Erro ao abrir modal: ${error.message}`,
            ephemeral: true
        });
        return false;
    }
}

async function handleLogsConfigModal(interaction) {
    const logType = interaction.customId.replace('modal_log_config_', '');
    const channelId = interaction.fields.getTextInputValue('channel_id').trim();

    try {
        const channel = await interaction.client.channels.fetch(channelId);
        if (!channel || !channel.isTextBased()) {
            await interaction.reply({
                content: 'Canal inválido. Verifique o ID e tente novamente.',
                ephemeral: true
            });
            return true;
        }

        setLogChannel(logType, channelId);

        // Atualizar a mensagem original com a nova configuração
        const { container, voltarButton } = createLogsPanel(interaction);
        
        await interaction.update({
            content: '',
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });

    } catch (error) {
        await interaction.reply({
            content: 'Erro ao configurar canal. Verifique o ID e tente novamente.',
            ephemeral: true
        });
    }

    return true;
}

module.exports = {
    createLogsPanel,
    handleLogsConfigSelect,
    handleLogsConfigModal,
    getLogChannel,
    setLogChannel,
    loadLogsConfig
};
