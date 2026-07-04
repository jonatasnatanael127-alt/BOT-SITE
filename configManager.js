
const { 
    ContainerBuilder, 
    SectionBuilder, 
    TextDisplayBuilder, 
    ThumbnailBuilder,
    ButtonBuilder, 
    ActionRowBuilder, 
    SeparatorBuilder, 
    SeparatorSpacingSize,
    StringSelectMenuBuilder,
    StringSelectMenuOptionBuilder
} = require('discord.js');
const { loadMaintenanceConfig, getTotalFerramentas, getFerramentasEmManutencao, getAllFerramentas } = require('./maintenanceManager');
const { Emojis } = require('../DataBaseJson');

function createGerenciarToolsPanel(interaction) {
    const config = loadMaintenanceConfig();
    const isActive = config.manutencaoGeral || false;
    const availableTools = getTotalFerramentas();
    const toolsInMaintenance = getFerramentasEmManutencao();
    const { loadConfig } = require('./configLoader');
    const botConfig = loadConfig();
    const isPublic = botConfig.accessMode === 'public';

    const container = new ContainerBuilder();

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciamento Tools\n\nOlá ${interaction.user.username} utilize meus botões abaixo, para gerenciar minhas funções do tools.\n\n**Status do Sistema**\n-# Manutenção geral: ${isActive ? '``Ativo``' : '``Desativado``'}\n-# Modo de Acesso: ${isPublic ? '``Público``' : '``Key (Restrito)``'}\n**Ferramentas**: \`\`${availableTools}\`\`\n-# Em manutenção: \`\`${toolsInMaintenance}/${availableTools}\`\``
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
                .setCustomId("toggle_manutencao")
                .setLabel(isActive ? "Desativar Manutenção" : "Ativar Sistema")
                .setStyle(isActive ? 4 : 3),
            new ButtonBuilder()
                .setCustomId("toggle_access_mode")
                .setLabel(isPublic ? "Mudar para Key" : "Mudar para Público")
                .setStyle(isPublic ? 1 : 3)
        )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({
            spacing: SeparatorSpacingSize.Small,
            divider: false,
        })
    );

    const ferramentas = getAllFerramentas();
    const ferramentasEmManutencao = config.ferramentasEmManutencao || [];
    
    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('gerenciar_ferramenta_manutencao')
        .setPlaceholder('Selecione uma ferramenta para manutenção...')
        .addOptions(
            ferramentas.map(f => 
                new StringSelectMenuOptionBuilder()
                    .setLabel(f.label)
                    .setDescription(ferramentasEmManutencao.includes(f.id) ? '✓ sistema em manutenção' : f.description)
                    .setValue(f.id)
            )
        );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(selectMenu)
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("voltar_config_principal")
            .setEmoji(`${Emojis.get(`voltar`)}`)
            .setStyle(2)
    );

    return { container, voltarButton };
}

module.exports = {
    createGerenciarToolsPanel
};
