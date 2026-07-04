
const axios = require('axios');
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle, EmbedBuilder } = require('discord.js');
const { loadTokens, validateToken } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');
const { Emojis } = require('../DataBaseJson');

const activeBackups = new Map();

function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function generateHTML(messages, recipientName) {
    let html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Backup - ${escapeHtml(recipientName)}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
            background: linear-gradient(135deg, #1e1e2e 0%, #2d2d44 100%);
            color: #e4e4e7;
            padding: 20px;
            min-height: 100vh;
        }
        
        .container {
            max-width: 1400px;
            margin: 0 auto;
            background: rgba(30, 30, 46, 0.95);
            border-radius: 16px;
            overflow: hidden;
            box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
            backdrop-filter: blur(10px);
        }
        
        .header {
            background: linear-gradient(135deg, #5865f2 0%, #7289da 100%);
            padding: 40px;
            position: relative;
            overflow: hidden;
        }
        
        .header::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: url('data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="rgba(255,255,255,0.1)"/></svg>');
            opacity: 0.1;
        }
        
        .header-content {
            position: relative;
            z-index: 1;
        }
        
        .header h1 {
            color: #ffffff;
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 12px;
            text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
        }
        
        .header-stats {
            display: flex;
            gap: 30px;
            flex-wrap: wrap;
            margin-top: 20px;
        }
        
        .stat-item {
            background: rgba(255, 255, 255, 0.15);
            padding: 12px 20px;
            border-radius: 8px;
            backdrop-filter: blur(10px);
        }
        
        .stat-label {
            color: rgba(255, 255, 255, 0.8);
            font-size: 12px;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 4px;
        }
        
        .stat-value {
            color: #ffffff;
            font-size: 20px;
            font-weight: 700;
        }
        
        .messages {
            padding: 30px;
        }
        
        .message {
            margin-bottom: 24px;
            display: flex;
            gap: 16px;
            padding: 16px;
            border-radius: 12px;
            transition: all 0.2s ease;
            position: relative;
        }
        
        .message:hover {
            background: rgba(88, 101, 242, 0.08);
            transform: translateX(4px);
        }
        
        .avatar {
            width: 48px;
            height: 48px;
            border-radius: 50%;
            flex-shrink: 0;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.3);
            border: 3px solid rgba(88, 101, 242, 0.3);
        }
        
        .message-content {
            flex: 1;
            min-width: 0;
        }
        
        .message-header {
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 8px;
        }
        
        .username {
            color: #ffffff;
            font-weight: 600;
            font-size: 17px;
        }
        
        .timestamp {
            color: #a1a1aa;
            font-size: 13px;
            background: rgba(161, 161, 170, 0.1);
            padding: 4px 10px;
            border-radius: 6px;
        }
        
        .message-text {
            color: #e4e4e7;
            line-height: 1.6;
            word-wrap: break-word;
            font-size: 15px;
        }
        
        .attachment {
            margin-top: 12px;
            border-radius: 8px;
            overflow: hidden;
        }
        
        .attachment img,
        .attachment video {
            max-width: 500px;
            max-height: 400px;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            cursor: pointer;
            transition: transform 0.2s ease;
        }
        
        .attachment img:hover,
        .attachment video:hover {
            transform: scale(1.02);
        }
        
        .attachment audio {
            width: 100%;
            max-width: 400px;
            border-radius: 8px;
        }
        
        .attachment a {
            color: #5865f2;
            text-decoration: none;
            font-weight: 500;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 10px 16px;
            background: rgba(88, 101, 242, 0.1);
            border-radius: 8px;
            transition: all 0.2s ease;
        }
        
        .attachment a:hover {
            background: rgba(88, 101, 242, 0.2);
            transform: translateX(2px);
        }
        
        .embed {
            background: rgba(45, 45, 68, 0.6);
            border-left: 4px solid #5865f2;
            padding: 16px 20px;
            margin-top: 12px;
            border-radius: 8px;
            backdrop-filter: blur(5px);
        }
        
        .embed-title {
            color: #5865f2;
            font-weight: 600;
            margin-bottom: 8px;
            font-size: 16px;
        }
        
        .embed-description {
            color: #d4d4d8;
            line-height: 1.5;
        }
        
        .footer {
            background: rgba(30, 30, 46, 0.8);
            padding: 24px;
            text-align: center;
            color: #a1a1aa;
            font-size: 14px;
            border-top: 1px solid rgba(88, 101, 242, 0.2);
        }
        
        @media (max-width: 768px) {
            .header h1 {
                font-size: 24px;
            }
            
            .header-stats {
                gap: 15px;
            }
            
            .message {
                padding: 12px;
            }
            
            .avatar {
                width: 40px;
                height: 40px;
            }
            
            .attachment img,
            .attachment video {
                max-width: 100%;
            }
        }
        
        ::-webkit-scrollbar {
            width: 12px;
        }
        
        ::-webkit-scrollbar-track {
            background: #1e1e2e;
        }
        
        ::-webkit-scrollbar-thumb {
            background: #5865f2;
            border-radius: 6px;
        }
        
        ::-webkit-scrollbar-thumb:hover {
            background: #7289da;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="header-content">
                <h1>Backup de Mensagens</h1>
                <div class="header-stats">
                    <div class="stat-item">
                        <div class="stat-label">Conversa com</div>
                        <div class="stat-value">${escapeHtml(recipientName)}</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Total de mensagens</div>
                        <div class="stat-value">${messages.length}</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Data do backup</div>
                        <div class="stat-value">${formatDate(Date.now())}</div>
                    </div>
                </div>
            </div>
        </div>
        <div class="messages">`;

    for (const msg of messages) {
        const avatarUrl = msg.author.avatar 
            ? `https://cdn.discordapp.com/avatars/${msg.author.id}/${msg.author.avatar}.png`
            : `https://cdn.discordapp.com/embed/avatars/${parseInt(msg.author.discriminator || '0') % 5}.png`;

        html += `
            <div class="message">
                <img src="${avatarUrl}" alt="Avatar" class="avatar">
                <div class="message-content">
                    <div class="message-header">
                        <span class="username">${escapeHtml(msg.author.username)}</span>
                        <span class="timestamp">${formatDate(msg.timestamp)}</span>
                    </div>`;

        if (msg.content) {
            html += `<div class="message-text">${escapeHtml(msg.content)}</div>`;
        }

        if (msg.attachments && msg.attachments.length > 0) {
            for (const att of msg.attachments) {
                html += `<div class="attachment">`;
                if (att.content_type?.startsWith('image/')) {
                    html += `<img src="${att.url}" alt="${escapeHtml(att.filename)}" loading="lazy">`;
                } else if (att.content_type?.startsWith('video/')) {
                    html += `<video controls><source src="${att.url}" type="${att.content_type}"></video>`;
                } else if (att.content_type?.startsWith('audio/')) {
                    html += `<audio controls><source src="${att.url}" type="${att.content_type}"></audio>`;
                } else {
                    html += `<a href="${att.url}" target="_blank">${escapeHtml(att.filename)}</a>`;
                }
                html += `</div>`;
            }
        }

        if (msg.embeds && msg.embeds.length > 0) {
            for (const embed of msg.embeds) {
                html += `<div class="embed">`;
                if (embed.title) {
                    html += `<div class="embed-title">${escapeHtml(embed.title)}</div>`;
                }
                if (embed.description) {
                    html += `<div class="embed-description">${escapeHtml(embed.description)}</div>`;
                }
                html += `</div>`;
            }
        }

        html += `
                </div>
            </div>`;
    }

    html += `
        </div>
        <div class="footer">
            <p>Backup gerado com segurança - suf Tools ${new Date().getFullYear()}</p>
        </div>
    </div>
</body>
</html>`;

    return html;
}

async function handleBackupMensagensModal(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const dmId = interaction.fields.getTextInputValue('dm_id_backup').trim();
    const canalId = interaction.fields.getTextInputValue('canal_destino_backup').trim();
    const userId = interaction.user.id;

    const tokens = loadTokens();
    const token = tokens[userId];

    if (!token) {
        await interaction.editReply({
            content: 'Token não configurado. Configure seu token primeiro.'
        });
        return true;
    }

    if (activeBackups.has(userId)) {
        await interaction.editReply({
            content: 'Você já tem um backup em andamento!'
        });
        return true;
    }

    try {
        activeBackups.set(userId, true);

        let recipientName = 'DM';
        
        const headers = {
            'Authorization': token,
            'Content-Type': 'application/json'
        };

        try {
            const canalResponse = await axios.get(`https://discord.com/api/v10/channels/${canalId}`, {
                headers,
                validateStatus: (status) => status < 500
            });

            if (canalResponse.status === 403) {
                throw new Error('Você não tem acesso ao canal de destino. Verifique o ID e suas permissões.');
            } else if (canalResponse.status === 404) {
                throw new Error('Canal de destino não encontrado. Verifique se o ID está correto.');
            } else if (canalResponse.status === 401) {
                throw new Error('Token inválido ou expirado. Configure novamente seu token.');
            } else if (canalResponse.status !== 200) {
                throw new Error('Erro ao validar canal de destino.');
            }

            const canalData = canalResponse.data;
            if (canalData.type !== 0 && canalData.type !== 5) {
                throw new Error('O canal de destino precisa ser um canal de texto.');
            }
        } catch (canalError) {
            throw canalError;
        }

        try {
            const dmResponse = await axios.get(`https://discord.com/api/v10/channels/${dmId}`, {
                headers,
                validateStatus: (status) => status < 500
            });

            if (dmResponse.status === 200) {
                const dmData = dmResponse.data;
                recipientName = dmData.recipients?.[0]?.username || dmData.name || 'DM';
            } else if (dmResponse.status === 403) {
                throw new Error('Você não tem acesso a esse canal.\n-# Verifique se o ID está correto e se você tem permissão para visualizar as mensagens.');
            } else if (dmResponse.status === 404) {
                throw new Error('Canal não encontrado. Verifique se o ID está correto.');
            } else if (dmResponse.status === 401) {
                throw new Error('Token inválido ou expirado. Configure novamente seu token.');
            }
        } catch (dmError) {
            if (dmError.message.includes('não tem acesso') || dmError.message.includes('não encontrado') || dmError.message.includes('Token inválido')) {
                throw dmError;
            }
        }

        await interaction.editReply({
            content: `Fazendo backup da mensagem . . .\n\nDM alvo: ${recipientName}\nProcesso: Iniciando...`
        });

        const messages = [];
        let lastId = null;
        let totalFetched = 0;

        while (true) {
            const url = `https://discord.com/api/v10/channels/${dmId}/messages?limit=100${lastId ? `&before=${lastId}` : ''}`;
            
            try {
                const response = await axios.get(url, {
                    headers,
                    validateStatus: (status) => status < 500,
                    timeout: 10000
                });

                if (response.status === 403) {
                    throw new Error('Você não tem acesso a esse canal.\n-# Verifique se o ID está correto e se você tem permissão para visualizar as mensagens.');
                }

                if (response.status === 404) {
                    throw new Error('Canal não encontrado. Verifique se o ID está correto.');
                }

                if (response.status === 401) {
                    throw new Error('Token inválido ou expirado. Configure novamente seu token.');
                }

                if (response.status !== 200) {
                    throw new Error(`Erro ao buscar mensagens: ${response.data?.message || 'Erro desconhecido'}`);
                }

                const batch = response.data;
                if (!batch || batch.length === 0) break;

                messages.push(...batch);
                totalFetched += batch.length;
                lastId = batch[batch.length - 1].id;

                if (totalFetched % 200 === 0) {
                    await interaction.editReply({
                        content: `Fazendo backup da mensagem . . .\n\nDM alvo: ${recipientName}\nProcesso: ${totalFetched} mensagens coletadas...`
                    });
                }

                await new Promise(resolve => setTimeout(resolve, 300));

                if (batch.length < 100) break;
                
            } catch (msgError) {
                throw msgError;
            }
        }

        if (messages.length === 0) {
            throw new Error('Nenhuma mensagem foi encontrada neste canal. Verifique se você tem acesso ao canal e se há mensagens para fazer backup.');
        }

        await interaction.editReply({
            content: `Fazendo backup da mensagem . . .\n\nDM alvo: ${recipientName}\nProcesso: ${totalFetched}/${totalFetched} - Gerando transcript...`
        });

        const htmlContent = generateHTML(messages.reverse(), recipientName);
        const buffer = Buffer.from(htmlContent, 'utf-8');

        const webhooksResponse = await axios.get(`https://discord.com/api/v10/channels/${canalId}/webhooks`, {
            headers,
            validateStatus: (status) => status < 500
        });

        let webhookUrl;
        const webhooks = webhooksResponse.data || [];
        const existingWebhook = webhooks.find(wh => wh.user?.id === userId);

        if (existingWebhook) {
            webhookUrl = `https://discord.com/api/v10/webhooks/${existingWebhook.id}/${existingWebhook.token}`;
        } else {
            const createWebhookResponse = await axios.post(
                `https://discord.com/api/v10/channels/${canalId}/webhooks`,
                {
                    name: 'Backup System'
                },
                { headers }
            );
            const newWebhook = createWebhookResponse.data;
            webhookUrl = `https://discord.com/api/v10/webhooks/${newWebhook.id}/${newWebhook.token}`;
        }

        const FormData = require('form-data');
        const form = new FormData();

        const embed = {
            title: 'Backup Concluído',
            description: '-# Aqui está o backup completo que você solicitou, baixe o arquivo e veja o histórico completo.',
            fields: [
                {
                    name: 'Backup de:',
                    value: `${recipientName}`,
                    inline: true
                },
                {
                    name: 'Total de Mensagens:',
                    value: `${totalFetched}`,
                    inline: true
                }
            ],
            color: 0x5865f2,
            footer: { text: 'suf Tools © As melhores Ferramentas' },
            timestamp: new Date().toISOString()
        };

        form.append('payload_json', JSON.stringify({ embeds: [embed] }));
        form.append('files[0]', buffer, {
            filename: `backup-${recipientName}-${Date.now()}.html`,
            contentType: 'text/html'
        });

        await axios.post(webhookUrl, form, {
            headers: form.getHeaders()
        });

        await interaction.editReply({
            content: `Processo de backup de mensagens completo!\n-# O transcript foi enviado para o canal destino.`
        });

        const { sendLogEmbed } = require('../Eventos/logsManager');
        if (interaction.guildId) {
            await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Backup de Mensagens');
        }

    } catch (error) {
        console.error('Erro no backup:', error);
        await interaction.editReply({
            content: `Erro ao fazer backup: ${error.message}`
        });
    } finally {
        activeBackups.delete(userId);
    }

    return true;
}

async function handleBackupMensagensSelect(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_backup_mensagens')
        .setTitle('Backup de Mensagens')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('dm_id_backup')
                    .setLabel('ID da DM')
                    .setPlaceholder('Coloque o ID da DM para fazer backup')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('canal_destino_backup')
                    .setLabel('ID do Canal do Servidor')
                    .setPlaceholder('Coloque o canal que irá ser enviado o backup')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            )
        );

    await interaction.showModal(modal);
    return true;
}

module.exports = {
    handleBackupMensagensModal,
    handleBackupMensagensSelect
};
