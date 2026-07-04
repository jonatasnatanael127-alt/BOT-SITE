const { 
    ContainerBuilder, 
    SectionBuilder, 
    TextDisplayBuilder, 
    ButtonBuilder, 
    ActionRowBuilder, 
    SeparatorBuilder, 
    SeparatorSpacingSize, 
    ThumbnailBuilder, 
    ModalBuilder, 
    TextInputBuilder, 
    TextInputStyle, 
    MessageFlags 
} = require('discord.js');
const { 
    getUserAutoBumpConfig, 
    setUserAutoBumpConfig, 
    clearUserAutoBumpConfig, 
    startAutoBump, 
    stopAutoBump, 
    isAutoBumpActive 
} = require('./autoBumpManager');
const { Emojis } = require('../DataBaseJson');

function formatTimestamp(timestamp) {
    if (!timestamp) return 'Nunca';
    return `<t:${Math.floor(timestamp / 1000)}:R>`;
}

function buildPanelContent(config, isActive, username) {
    const servidorStatus = config?.serverId 
        ? `Configurado (\`${config.serverId}\`)` 
        : 'Não configurado';
    
    const canalStatus = config?.channelId 
        ? `<#${config.channelId}>` 
        : 'Não Configurado';
    
    const sistemaStatus = isActive ? '``Ativo``' : '``Desativado``';
    
    const lastBumpText = config?.lastBump 
        ? formatTimestamp(config.lastBump)
        : 'Nenhum bump ainda';
    
    const nextBumpText = config?.nextBump
        ? formatTimestamp(config.nextBump)
        : 'N/A';

    return `# Auto Bump

Seja bem-vindo **${username}** ao painel de Auto Bump.

**Seus servidores**
-# ${servidorStatus}
**Canal do bump**
-# ${canalStatus}
**Status do sistema**
-# Auto Bump: ${sistemaStatus}
**Último bump**
-# ${lastBumpText}
**Próximo bump**
-# ${nextBumpText}`;
}

function buildContainer(content, avatarUrl) {
    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({ content })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: avatarUrl }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({
            spacing: SeparatorSpacingSize.Small,
            divider: true
        })
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('autobump_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('autobump_resetar')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2)
        )
    );

    return container;
}

function buildActionRow(config, isActive) {
    const canActivate = config && config.serverId && config.channelId && !isActive;

    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('autobump_ativar')
            .setLabel('Ativar')
            .setStyle(3)
            .setDisabled(!canActivate),
        new ButtonBuilder()
            .setCustomId('autobump_desativar')
            .setLabel('Desativar')
            .setStyle(2)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );
}

async function showAutoBumpPanel(interaction) {
    const config = getUserAutoBumpConfig(interaction.user.id);
    const isActive = isAutoBumpActive(interaction.user.id);

    const content = buildPanelContent(config, isActive, interaction.user.username);
    const container = buildContainer(content, interaction.client.user.displayAvatarURL());
    const actionRow = buildActionRow(config, isActive);

    await interaction.update({
        components: [container.toJSON(), actionRow],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
    });

    return true;
}

async function handleAutoBumpConfigurarButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_autobump_config')
        .setTitle('Configurar Auto Bump');

    modal.addComponents(
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId('server_id')
                .setLabel('ID do servidor')
                .setPlaceholder('Coloque o ID do servidor do bump')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
        ),
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId('channel_id')
                .setLabel('ID do canal bump')
                .setPlaceholder('Coloque o ID do canal de bump')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
        )
    );

    await interaction.showModal(modal);
    return true;
}

async function handleAutoBumpConfigModal(interaction) {
    const userId = interaction.user.id;
    const serverId = interaction.fields.getTextInputValue('server_id').trim();
    const channelId = interaction.fields.getTextInputValue('channel_id').trim();

    if (!/^\d{17,19}$/.test(serverId) || !/^\d{17,19}$/.test(channelId)) {
        await interaction.reply({
            content: 'IDs inválidos! Certifique-se de usar IDs válidos do Discord.',
            flags: MessageFlags.Ephemeral
        });
        return true;
    }

    setUserAutoBumpConfig(userId, { serverId, channelId });

    await interaction.deferUpdate();

    const config = getUserAutoBumpConfig(userId);
    const isActive = isAutoBumpActive(userId);

    const content = buildPanelContent(config, isActive, interaction.user.username);
    const container = buildContainer(content, interaction.client.user.displayAvatarURL());
    const actionRow = buildActionRow(config, isActive);

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
    });

    return true;
}

async function handleAutoBumpResetarButton(interaction) {
    const userId = interaction.user.id;
    
    stopAutoBump(userId);
    clearUserAutoBumpConfig(userId);

    await interaction.deferUpdate();

    const content = buildPanelContent(null, false, interaction.user.username);
    const container = buildContainer(content, interaction.client.user.displayAvatarURL());
    const actionRow = buildActionRow(null, false);

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
    });

    return true;
}

async function handleAutoBumpDesativarButton(interaction) {
    const userId = interaction.user.id;
    
    stopAutoBump(userId);

    await interaction.deferUpdate();

    const config = getUserAutoBumpConfig(userId);
    const isActive = isAutoBumpActive(userId);

    const content = buildPanelContent(config, isActive, interaction.user.username);
    const container = buildContainer(content, interaction.client.user.displayAvatarURL());
    const actionRow = buildActionRow(config, isActive);

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
    });

    await interaction.followUp({
        content: 'Auto Bump desativado com sucesso!',
        flags: MessageFlags.Ephemeral
    });

    return true;
}

async function handleAutoBumpAtivarButton(interaction) {
    const userId = interaction.user.id;
    const config = getUserAutoBumpConfig(userId);

    if (!config || !config.serverId || !config.channelId) {
        await interaction.reply({
            content: 'Você precisa configurar o Auto Bump antes de ativar!',
            flags: MessageFlags.Ephemeral
        });
        return true;
    }

    const { loadTokens } = require('./tokenManager');
    const tokens = loadTokens();

    if (!tokens[userId]) {
        await interaction.reply({
            content: 'Token não encontrado! Configure seu token primeiro.',
            flags: MessageFlags.Ephemeral
        });
        return true;
    }

    await interaction.deferUpdate();

    try {
        await startAutoBump(userId, tokens[userId], config);

        const isActive = isAutoBumpActive(userId);
        const updatedConfig = getUserAutoBumpConfig(userId);

        const content = buildPanelContent(updatedConfig, isActive, interaction.user.username);
        const container = buildContainer(content, interaction.client.user.displayAvatarURL());
        const actionRow = buildActionRow(updatedConfig, isActive);

        await interaction.editReply({
            components: [container.toJSON(), actionRow],
            flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
        });

        await interaction.followUp({
            content: 'Auto Bump ativado com sucesso! O primeiro bump será executado agora.',
            flags: MessageFlags.Ephemeral
        });
    } catch (error) {
        await interaction.editReply({
            components: [
                buildContainer(
                    buildPanelContent(config, false, interaction.user.username),
                    interaction.client.user.displayAvatarURL()
                ).toJSON(),
                buildActionRow(config, false)
            ],
            flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
        });

        await interaction.followUp({
            content: `Erro ao ativar Auto Bump:\n\`\`\`${error.message}\`\`\``,
            flags: MessageFlags.Ephemeral
        });
    }

    return true;
}

module.exports = {
    showAutoBumpPanel,
    handleAutoBumpConfigurarButton,
    handleAutoBumpConfigModal,
    handleAutoBumpResetarButton,
    handleAutoBumpDesativarButton,
    handleAutoBumpAtivarButton
};