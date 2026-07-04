const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, ButtonBuilder, ActionRowBuilder, SeparatorBuilder, SeparatorSpacingSize, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, AttachmentBuilder } = require('discord.js');
const { getBlacklistCount, addUserToBlacklist, removeUserFromBlacklist, getBlacklistedUsers } = require('./blacklistManager');
const { Emojis } = require('../DataBaseJson');

function createBlacklistPanel(interaction) {
    const blacklistCount = getBlacklistCount();

    const container = new ContainerBuilder();
    container.setAccentColor(0x000);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciar Blacklist\n\nOlá ${interaction.user.username}, gerencie os usuários banidos do Strong Tools.\n\n**Usuários na blacklist**: \`\`${blacklistCount}\`\``
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: interaction.client.user.displayAvatarURL() }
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
                .setCustomId('blacklist_adicionar')
                .setLabel('Adicionar Usuário')
                .setStyle(3),
            new ButtonBuilder()
                .setCustomId('blacklist_remover')
                .setLabel('Remover Usuário')
                .setStyle(4),
            new ButtonBuilder()
                .setCustomId('blacklist_ver')
                .setLabel('Ver Usuários')
                .setStyle(2)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_config_principal')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    return { container, voltarButton };
}

async function handleBlacklistAdicionarButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_blacklist_adicionar')
        .setTitle('Adicionar à Blacklist');

    modal.addComponents(
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId('user_id')
                .setLabel('ID do Usuário')
                .setPlaceholder('Insira o ID do usuário')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
        )
    );

    await interaction.showModal(modal);
    return true;
}

async function handleBlacklistRemoverButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_blacklist_remover')
        .setTitle('Remover da Blacklist');

    modal.addComponents(
        new ActionRowBuilder().addComponents(
            new TextInputBuilder()
                .setCustomId('user_id')
                .setLabel('ID do Usuário')
                .setPlaceholder('Insira o ID do usuário')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
        )
    );

    await interaction.showModal(modal);
    return true;
}

async function handleBlacklistVerButton(interaction) {
    const users = getBlacklistedUsers();

    if (users.length === 0) {
        await interaction.reply({
            content: 'Nenhum usuário na blacklist.',
            ephemeral: true
        });
        return true;
    }

    const usersText = users.join('\n');
    const buffer = Buffer.from(usersText, 'utf-8');
    const attachment = new AttachmentBuilder(buffer, { name: 'blacklist.txt' });

    await interaction.reply({
        content: `**${users.length} usuários na blacklist**`,
        files: [attachment],
        ephemeral: true
    });

    return true;
}

async function handleBlacklistAdicionarModal(interaction) {
    const userId = interaction.fields.getTextInputValue('user_id').trim();

    const added = addUserToBlacklist(userId);

    await interaction.deferUpdate();

    const { container, voltarButton } = createBlacklistPanel(interaction);

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    if (added) {
        await interaction.followUp({
            content: `Usuário \`${userId}\` adicionado à blacklist com sucesso!`,
            ephemeral: true
        });
    } else {
        await interaction.followUp({
            content: `Usuário \`${userId}\` já está na blacklist.`,
            ephemeral: true
        });
    }

    return true;
}

async function handleBlacklistRemoverModal(interaction) {
    const userId = interaction.fields.getTextInputValue('user_id').trim();

    const removed = removeUserFromBlacklist(userId);

    await interaction.deferUpdate();

    const { container, voltarButton } = createBlacklistPanel(interaction);

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    if (removed) {
        await interaction.followUp({
            content: `Usuário \`${userId}\` removido da blacklist com sucesso!`,
            ephemeral: true
        });
    } else {
        await interaction.followUp({
            content: `Usuário \`${userId}\` não está na blacklist.`,
            ephemeral: true
        });
    }

    return true;
}

module.exports = {
    createBlacklistPanel,
    handleBlacklistAdicionarButton,
    handleBlacklistRemoverButton,
    handleBlacklistVerButton,
    handleBlacklistAdicionarModal,
    handleBlacklistRemoverModal
};
