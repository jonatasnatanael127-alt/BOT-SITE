const { EmbedBuilder } = require('discord.js');
const { getLogChannel } = require('../Functions/logsConfigManager');
const { Emojis } = require('../DataBaseJson');

async function sendLogEmbed(client, userId, guildId, functionName, status = 'Finalizado com sucesso!') {
    const channelId = getLogChannel('logsNotificacoes');
    if (!channelId) return;

    try {
        const channel = await client.channels.fetch(channelId);
        if (!channel) return;

        const user = await client.users.fetch(userId);
        if (!user) return;

        const embed = new EmbedBuilder()
            .setAuthor({
                name: user.username,
                iconURL: user.displayAvatarURL()
            })
            .setDescription(`-# ${Emojis.get('user')} <@${userId}>`)
            .addFields(
  { name: `${Emojis.get('name')} **Username:**`, value: `\`\`${user.username}\`\``, inline: true },
  { name: `${Emojis.get('ID')} **ID:**`, value: `\`\`${userId}\`\``, inline: true },
  { name: `${Emojis.get('bandeira')} **Status:**`, value: `\`\`${status}\`\``, inline: false }
)
            .setThumbnail(user.displayAvatarURL())
            .setTimestamp();

        await channel.send({ 
            content: `Seu processo de **${functionName}** foi concluído com sucesso: <t:${Math.floor(Date.now() / 1000)}:R>`,
            embeds: [embed] 
        });
    } catch (error) {}
}

async function sendKeyRedemptionLog(client, userId, keyString, duracao) {
    const channelId = getLogChannel('logsResgateKey');
    if (!channelId) return;

    try {
        const channel = await client.channels.fetch(channelId);
        if (!channel) return;

        const user = await client.users.fetch(userId);
        if (!user) return;

        const embed = new EmbedBuilder()
            .setTitle('Nova Key Resgatada')
            .addFields(
                { name: 'Username', value: `\`\`${user.username}\`\``, inline: false },
                { name: 'Duração', value: `\`\`${duracao}\`\``, inline: false },
                { name: 'Key Resgatada', value: `\`\`${keyString}\`\``, inline: false }
            )
            .setThumbnail(user.displayAvatarURL())
            .setTimestamp();

        await channel.send({ embeds: [embed] });
    } catch (error) {}
}

async function sendExpiredPlanLog(client, userId, dmSent, roleRemoved) {
    const channelId = getLogChannel('logsPlanosExpirados');
    if (!channelId) return;

    try {
        const channel = await client.channels.fetch(channelId);
        if (!channel) return;

        const user = await client.users.fetch(userId);
        if (!user) return;

        const embed = new EmbedBuilder()
            .setTitle('Plano Tools expirado!')
            .addFields(
                { name: 'Username', value: `\`\`${user.username}\`\``, inline: false },
                { 
                    name: 'Status', 
                    value: `-# Notificado na dm: \`\`${dmSent ? 'Sim' : 'Não'}\`\`\n-# Cargo removido: \`\`${roleRemoved ? 'Sim' : 'Não'}\`\``, 
                    inline: false 
                }
            )
            .setThumbnail(user.displayAvatarURL())
            .setTimestamp();

        await channel.send({ embeds: [embed] });
    } catch (error) {}
}

module.exports = {
    sendLogEmbed,
    sendKeyRedemptionLog,
    sendExpiredPlanLog
};