
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { setLogsChannel } = require('./logsManager');

async function handleLogsConfigModal(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const channelId = interaction.fields.getTextInputValue('channel_id').trim();
    const guildId = interaction.guildId;

    if (!guildId) {
        await interaction.editReply({
            content: 'Este comando só pode ser usado em servidores.'
        });
        return true;
    }

    try {
        const channel = await interaction.client.channels.fetch(channelId);
        if (!channel || !channel.isTextBased()) {
            await interaction.editReply({
                content: 'Canal inválido. Verifique o ID e tente novamente.'
            });
            return true;
        }

        setLogsChannel(guildId, channelId);

        await interaction.editReply({
            content: `Canal de logs configurado com sucesso: <#${channelId}>`
        });
    } catch (error) {
        await interaction.editReply({
            content: 'Erro ao configurar canal de logs. Verifique o ID e tente novamente.'
        });
    }

    return true;
}

async function handleLogsConfigSelect(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_logs_config')
        .setTitle('Configurar Canal de Logs');

    const channelIdInput = new TextInputBuilder()
        .setCustomId('channel_id')
        .setLabel('ID do Canal de Logs')
        .setStyle(TextInputStyle.Short)
        .setPlaceholder('Digite o ID do canal')
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(channelIdInput)
    );

    await interaction.showModal(modal);
    return true;
}

module.exports = {
    handleLogsConfigModal,
    handleLogsConfigSelect
};
