
const { 
    SlashCommandBuilder, 
    ApplicationCommandType, 
    MessageFlags, 
    SectionBuilder, 
    TextDisplayBuilder, 
    ButtonBuilder, 
    ContainerBuilder, 
    ThumbnailBuilder, 
    ActionRowBuilder, 
    SeparatorBuilder, 
    SeparatorSpacingSize 
} = require("discord.js");
const path = require('path');
const config = require('../config.json');
const { Emojis } = require('../DataBaseJson');

const configPath = path.join(__dirname, '../config.json');

function createConfigPanel(interaction) {
    const container = new ContainerBuilder();

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Painel de Controle`
                })
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `-# Seja bem vindo(a) **${interaction.user.username}** ao painel de gerenciamento.`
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
                .setCustomId("config_gerenciar_tools")
                .setLabel("Gerenciar Tools")
                .setEmoji(`${Emojis.get(`gerenciar`)}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId("config_definicoes")
                .setLabel("Definições")
                .setEmoji(`${Emojis.get(`definicoes`)}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId("config_criar_keys")
                .setLabel("Gerenciar Keys")
                .setEmoji(`${Emojis.get(`keySystem`)}`)
                .setStyle(2)
        )
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("config_blacklist")
                .setLabel("Gerenciar Blacklist")
                .setEmoji(`${Emojis.get(`martelo`)}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId("config_gerenciar_rpc")
                .setLabel("Gerenciar RPC")
                .setEmoji(`${Emojis.get(`rich`)}`)
                .setStyle(2)
        )
    );

    const linkButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setLabel("Movence")
            .setStyle(5)
            .setURL("https://discord.gg/movence")
    );

    return { container, linkButton };
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('config')
        .setDescription('Painel de gerenciamento da .gg/movence'),
    type: ApplicationCommandType.ChatInput,
    createConfigPanel,
    
    async execute(interaction) {
        if (!config.ownerId.includes(interaction.user.id)) {
            await interaction.reply({
                content: 'Apenas o dono pode usar este comando!',
                ephemeral: true
            });
            return;
        }

        await interaction.deferReply({ ephemeral: true });

        const { container, linkButton } = createConfigPanel(interaction);

        await interaction.editReply({
            components: [container.toJSON(), linkButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
    }
};
