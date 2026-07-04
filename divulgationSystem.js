const { setExecutionActive, removeExecution } = require('./executionManager');
const { Emojis } = require('../DataBaseJson');
const { loadTokens, validateToken } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');
const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ButtonBuilder, MessageFlags, ActionRowBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
const fs = require('fs');
const path = require('path');

const temporarioPath = path.join(__dirname, '../DataBaseJson/Temporario.json');

function loadTemporario() {
    if (fs.existsSync(temporarioPath)) {
        try {
            return JSON.parse(fs.readFileSync(temporarioPath, 'utf8'));
        } catch (error) {
            return {};
        }
    }
    return {};
}

function saveTemporario(data) {
    fs.writeFileSync(temporarioPath, JSON.stringify(data, null, 4));
}

function getUserDivulgacaoConfig(userId) {
    const temp = loadTemporario();
    return temp[userId] || null;
}

function setUserDivulgacaoConfig(userId, config) {
    const temp = loadTemporario();
    if (!temp[userId]) {
        temp[userId] = { sentTo: [] };
    }
    Object.assign(temp[userId], config);
    saveTemporario(temp);
}

function clearUserContent(userId) {
    const temp = loadTemporario();
    if (temp[userId]) {
        delete temp[userId].contentPersonalizado;
        delete temp[userId].imagemUrl;
        saveTemporario(temp);
    }
}

function clearUserEmbed(userId) {
    const temp = loadTemporario();
    if (temp[userId]) {
        delete temp[userId].embedPersonalizado;
        saveTemporario(temp);
    }
}

function clearUserBotoes(userId) {
    const temp = loadTemporario();
    if (temp[userId]) {
        delete temp[userId].botoes;
        saveTemporario(temp);
    }
}

function addUserToTemporario(userId, targetUserId) {
    const temp = loadTemporario();
    if (!temp[userId]) {
        temp[userId] = { sentTo: [] };
    }
    if (!temp[userId].sentTo) {
        temp[userId].sentTo = [];
    }
    if (!temp[userId].sentTo.includes(targetUserId)) {
        temp[userId].sentTo.push(targetUserId);
    }
    saveTemporario(temp);
}

function clearUserTemporario(userId) {
    const temp = loadTemporario();
    if (temp[userId]) {
        delete temp[userId];
    }
        saveTemporario(temp);
}

function getUserTemporario(userId) {
    const temp = loadTemporario();
    return temp[userId]?.sentTo || [];
}

const container = new ContainerBuilder().addSeparatorComponents(
    new SeparatorBuilder()
        .setSpacing(SeparatorSpacingSize.Small)
        .setDivider(true)
);

function createMessageConfigButtons(hasContent, hasEmbed, hasBotoes) {
    const firstRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('divulgacao_definir_content')
            .setLabel('Definir Content')
            .setEmoji(`${Emojis.get(`lapis`)}`)
            .setStyle(2),
        new ButtonBuilder()
            .setCustomId('divulgacao_limpar_content')
            .setLabel('Limpar')
            .setEmoji(`${Emojis.get(`lixeira`)}`)
            .setStyle(4)
            .setDisabled(!hasContent)
    );

    const secondRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('divulgacao_definir_embed')
            .setLabel('Definir Embed')
            .setEmoji(`${Emojis.get(`lapis`)}`)
            .setStyle(2),
        new ButtonBuilder()
            .setCustomId('divulgacao_limpar_embed')
            .setLabel('Limpar')
            .setEmoji(`${Emojis.get(`lixeira`)}`)
            .setStyle(4)
            .setDisabled(!hasEmbed)
    );

    const thirdRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('divulgacao_botoes')
            .setLabel('Criar Botões')
            .setEmoji(`${Emojis.get(`button`)}`)
            .setStyle(3),
        new ButtonBuilder()
            .setCustomId('divulgacao_limpar_botoes')
            .setLabel('Limpar')
            .setEmoji(`${Emojis.get(`lixeira`)}`)
            .setStyle(4)
            .setDisabled(!hasBotoes)
    );

    const fourthRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('divulgacao_preview')
            .setLabel('Preview')
            .setEmoji(`${Emojis.get(`click`)}`)
            .setStyle(1)
            .setDisabled(!hasContent && !hasEmbed),
        new ButtonBuilder()
            .setCustomId('divulgacao_voltar_painel')
            .setEmoji(`${Emojis.get(`voltar`)}`)
            .setStyle(2)
    );

    return [firstRow, secondRow, thirdRow, fourthRow];
}

function createMainPanelContainer(interaction, config) {
    const tokensCount = config && config.tokens ? config.tokens.length : 0;
    const cargoStatus = config && config.cargoAlvoId ? `-# Configurado` : '-# Não configurado';

    let servidorStatus = '-# Não configurado';
    if (config && config.servidorAlvoId) {
        try {
            const guild = interaction.client.guilds.cache.get(config.servidorAlvoId);
            const serverName = guild ? guild.name : 'Servidor';
            servidorStatus = `-# ${serverName} (${config.servidorAlvoId})`;
        } catch {
            servidorStatus = `-# Servidor (${config.servidorAlvoId})`;
        }
    }

    const mensagemStatus = config && config.contentPersonalizado ? '-# Configurado' : '-# Não configurado';

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Sistema de Divulgação\n\n> Configure todas as funções, antes de poder iniciar uma divulgação.\n\n**Tokens Cadastrados**\n-# Tokens: \`${tokensCount}\`\n**Cargo**\n${cargoStatus}\n**Servidor Alvo**\n${servidorStatus}\n**Mensagem**\n${mensagemStatus}`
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

    const hasTokens = config && config.tokens && config.tokens.length > 0;

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('divulgacao_iniciar')
                .setLabel('Disparar')
                .setEmoji(`${Emojis.get(`foguete`)}`)
                .setStyle(2)
                .setDisabled(!hasTokens),
            new ButtonBuilder()
                .setCustomId('divulgacao_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get(`configurar`)}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('divulgacao_editar_mensagem')
                .setLabel('Editar Mensagem')
                .setEmoji(`${Emojis.get(`mensagem`)}`)
                .setStyle(2)
                .setDisabled(!hasTokens),
            new ButtonBuilder()
                .setCustomId('divulgacao_limpar_config')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get(`resetar`)}`)
                .setStyle(2)
                .setDisabled(!hasTokens),
            new ButtonBuilder()
                .setCustomId('divulgacao_voltar')
                .setEmoji(`${Emojis.get(`voltar`)}`)
                .setStyle(2)
        )
    );

    return container;
}

async function updateMessageConfigPanel(interaction, config, followUpMessage = null, isDeferred = false) {
    const hasContent = !!config.contentPersonalizado;
    const hasEmbed = !!config.embedPersonalizado;
    const hasBotoes = config.botoes && config.botoes.length > 0;

    const rows = createMessageConfigButtons(hasContent, hasEmbed, hasBotoes);

    const container = new ContainerBuilder()
        .setAccentColor(0x8a2be2)
        .addTextDisplayComponents(
            new TextDisplayBuilder({ content: '# Configure a mensagem de divulgação:' })
        )

        .addSeparatorComponents(
            new SeparatorBuilder({
                spacing: SeparatorSpacingSize.Small,
                divider: true,
            })
        );

    rows.forEach(row => container.addActionRowComponents(row));

    const updateMethod = isDeferred ? 'editReply' : 'update';
    await interaction[updateMethod]({
        embeds: [],
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    if (followUpMessage) {
        await interaction.followUp({ content: followUpMessage, ephemeral: true });
    }
}

async function iniciarDivulgacao(interaction, tokens, servidorAlvoId, cargoAlvoId = null) {
    const userId = interaction.user.id;

    try {
        const axios = require('axios');

        setExecutionActive(userId, 'divulgacao');

        await interaction.editReply({ content: '**Validando tokens e buscando membros...**', components: [] });

        const tokensValidos = [];
        for (const token of tokens.slice(0, 5)) {
            try {
                const headers = { 'Authorization': `Bot ${token}`, 'Content-Type': 'application/json' };
                const testResponse = await axios.get('https://discord.com/api/v10/users/@me', { headers });
                if (testResponse.data?.id) tokensValidos.push(token);
            } catch (error) {
                console.error(`Token inválido: ${error.response?.status || error.message}`);
            }
        }

        if (tokensValidos.length === 0) {
            clearUserTemporario(userId);
            removeExecution(userId, 'divulgacao');
            await interaction.editReply({ content: '**Erro: Nenhum token válido encontrado!**\n-# Verifique os tokens e tente novamente.', components: [] });
            return;
        }

        let membrosAlvo = [];
        const membrosIds = new Set();

        for (const token of tokensValidos) {
            try {
                const headers = { 'Authorization': `Bot ${token}`, 'Content-Type': 'application/json' };
                const membersResponse = await axios.get(`https://discord.com/api/v10/guilds/${servidorAlvoId}/members?limit=1000`, { headers });

                if (Array.isArray(membersResponse.data)) {
                    for (const member of membersResponse.data) {
                        if (member.user.bot || membrosIds.has(member.user.id)) continue;
                        if (cargoAlvoId && !member.roles.includes(cargoAlvoId)) continue;

                        membrosIds.add(member.user.id);
                        membrosAlvo.push({ id: member.user.id, username: member.user.username });
                    }
                }
            } catch (error) {
                console.error(`Erro ao buscar membros: ${error.response?.status || error.message}`);
            }
        }

        const jaEnviados = getUserTemporario(userId);
        membrosAlvo = membrosAlvo.filter(m => !jaEnviados.includes(m.id));

        if (membrosAlvo.length === 0) {
            clearUserTemporario(userId);
            removeExecution(userId, 'divulgacao');
            await interaction.editReply({ content: membrosIds.size === 0 ? 'Erro: Nenhum membro encontrado!' : 'Erro: Todos os membros já receberam DM!', components: [] });
            return;
        }

        let enviados = 0;
        let tokenAtualIndex = 0;

        for (const membro of membrosAlvo) {
            const config = getUserDivulgacaoConfig(userId);
            if (!config || !config.ativo) {
                await interaction.editReply({
                    content: `Divulgação interrompida!\nÚltima DM: \`${membro.username}\`\nEnviados: \`${enviados}/${membrosAlvo.length}\``,
                    components: []
                });
                clearUserTemporario(userId);
                removeExecution(userId, 'divulgacao');
                return;
            }

            let dmEnviada = false;
            let tentativas = 0;

            while (!dmEnviada && tentativas < tokensValidos.length) {
                const token = tokensValidos[tokenAtualIndex];

                try {
                    const headers = {
                        'Authorization': `Bot ${token}`,
                        'Content-Type': 'application/json'
                    };

                    const dmResponse = await axios.post(
                        'https://discord.com/api/v10/users/@me/channels',
                        { recipient_id: membro.id },
                        { headers }
                    );

                    if (dmResponse.data && dmResponse.data.id) {
                        const channelId = dmResponse.data.id;

                        const messageConfig = getUserDivulgacaoConfig(userId);
                        const mensagemEnvio = messageConfig && messageConfig.contentPersonalizado ? messageConfig.contentPersonalizado : '';

                        const messageData = {
                            content: mensagemEnvio || undefined
                        };

                        if (messageConfig && messageConfig.embedPersonalizado) {
                            const embedData = {
                                author: messageConfig.embedPersonalizado.author ? { name: messageConfig.embedPersonalizado.author } : undefined,
                                title: messageConfig.embedPersonalizado.titulo || undefined,
                                description: messageConfig.embedPersonalizado.descricao,
                                footer: messageConfig.embedPersonalizado.footer ? { text: messageConfig.embedPersonalizado.footer } : undefined,
                                image: messageConfig.embedPersonalizado.imagem ? { url: messageConfig.embedPersonalizado.imagem } : undefined,
                                color: messageConfig.embedPersonalizado.cor || undefined
                            };
                            messageData.embeds = [embedData];
                        }

                        if (messageConfig && messageConfig.botoes && messageConfig.botoes.length > 0) {
                            messageData.components = [{
                                type: 1,
                                components: messageConfig.botoes.map(botao => ({
                                    type: 2,
                                    style: 5,
                                    label: botao.nome,
                                    url: botao.url
                                }))
                            }];
                        }

                        if (messageConfig && messageConfig.imagemUrl && !messageConfig.embedPersonalizado) {
                            try {
                                const FormData = require('form-data');
                                const form = new FormData();

                                const imageResponse = await axios.get(messageConfig.imagemUrl, { responseType: 'arraybuffer' });
                                const imageBuffer = Buffer.from(imageResponse.data);
                                const imageName = messageConfig.imagemUrl.split('/').pop().split('?')[0] || 'image.png';

                                form.append('files[0]', imageBuffer, { filename: imageName });

                                if (messageData.content) {
                                    form.append('payload_json', JSON.stringify({
                                        content: messageData.content,
                                        components: messageData.components
                                    }));
                                } else {
                                    form.append('payload_json', JSON.stringify({
                                        components: messageData.components
                                    }));
                                }

                                await axios.post(
                                    `https://discord.com/api/v10/channels/${channelId}/messages`,
                                    form,
                                    {
                                        headers: {
                                            'Authorization': `Bot ${token}`,
                                            ...form.getHeaders()
                                        }
                                    }
                                );
                            } catch (error) {
                                await axios.post(
                                    `https://discord.com/api/v10/channels/${channelId}/messages`,
                                    messageData,
                                    { headers }
                                );
                            }
                        } else {
                            await axios.post(
                                `https://discord.com/api/v10/channels/${channelId}/messages`,
                                messageData,
                                { headers }
                            );
                        }

                        enviados++;
                        dmEnviada = true;
                        addUserToTemporario(userId, membro.id);

                        await interaction.editReply({
                            content: `**Divulgação iniciada!**\n\nÚltima DM: \`${membro.username}\`\nEnviados: \`${enviados}/${membrosAlvo.length}\`\nToken atual: \`${tokenAtualIndex + 1}/${tokensValidos.length}\``,
                            components: [
                                {
                                    type: 1,
                                    components: [
                                        {
                                            type: 2,
                                            label: 'Parar Execução',
                                            style: 4,
                                            custom_id: `parar_divulgacao_${userId}_${servidorAlvoId}`
                                        }
                                    ]
                                }
                            ]
                        });

                        await new Promise(resolve => setTimeout(resolve, 2000));
                    }
                } catch (error) {
                    console.error(`Erro com token ${tokenAtualIndex + 1}: ${error.response?.status || error.message}`);
                    tokenAtualIndex = (tokenAtualIndex + 1) % tokensValidos.length;
                    tentativas++;
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            }
        }

        clearUserTemporario(userId);
        removeExecution(userId, 'divulgacao');

        await interaction.editReply({
            content: `Divulgação concluída!\n\nMensagens enviadas: ${enviados}\nFalhas: ${membrosAlvo.length - enviados}`,
            components: []
        });

        const { sendLogEmbed } = require('../Eventos/logsManager');
        if (interaction.guildId) {
            await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Sistema de Divulgação');
        }

    } catch (error) {
        clearUserTemporario(userId);
        removeExecution(userId, 'divulgacao');
        throw error;
    }
}

async function pararDivulgacao(userId, serverId) {
    const config = getUserDivulgacaoConfig(userId);

    if (!config) {
        return false;
    }

    config.ativo = false;
    setUserDivulgacaoConfig(userId, config);
    clearUserTemporario(userId);
    removeExecution(userId, 'divulgacao');

    return true;
}

async function handleDivulgacaoConfigModal(interaction) {
    const tokensBrutos = interaction.fields.getTextInputValue('tokens_bots').trim();
    const servidorAlvoId = interaction.fields.getTextInputValue('servidor_alvo_id').trim();
    const cargoAlvoId = interaction.fields.getTextInputValue('cargo_alvo_id').trim();
    const userId = interaction.user.id;

    const tokens = tokensBrutos.split('\n').map(t => t.trim()).filter(t => t.length > 0);

    if (tokens.length === 0) {
        await interaction.reply({
            content: 'Você precisa fornecer pelo menos 1 token!',
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    if (tokens.length > 5) {
        await interaction.reply({
            content: 'Você pode fornecer no máximo 5 tokens!',
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    const config = {
        tokens,
        servidorAlvoId,
        cargoAlvoId: cargoAlvoId.length > 0 ? cargoAlvoId : null
    };

    setUserDivulgacaoConfig(userId, config);

    const container = createMainPanelContainer(interaction, config);

    await interaction.update({
        embeds: [],
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleDivulgacaoEmbedModal(interaction) {
    const author = interaction.fields.getTextInputValue('embed_author').trim();
    const titulo = interaction.fields.getTextInputValue('embed_titulo').trim();
    const descricao = interaction.fields.getTextInputValue('embed_descricao').trim();
    const footer = interaction.fields.getTextInputValue('embed_footer').trim();
    let cor = interaction.fields.getTextInputValue('embed_cor').trim();
    const userId = interaction.user.id;

    if (cor && cor.startsWith('#')) {
        cor = cor.substring(1);
    }

    if (cor && !/^[0-9A-Fa-f]{6}$/.test(cor)) {
        await interaction.reply({
            content: 'Cor inválida! Use formato hexadecimal (Ex: #FF0000 ou FF0000)',
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    const config = getUserDivulgacaoConfig(userId) || {};

    config.embedPersonalizado = { descricao };

    if (titulo) {
        config.embedPersonalizado.titulo = titulo;
    }

    if (author) {
        config.embedPersonalizado.author = author;
    }

    if (footer) {
        config.embedPersonalizado.footer = footer;
    }

    if (cor) {
        config.embedPersonalizado.cor = parseInt(cor, 16);
    }

    setUserDivulgacaoConfig(userId, config);

    await updateMessageConfigPanel(interaction, config, 'Embed Definido com Sucesso!');

    return true;
}

async function handleDivulgacaoContentModal(interaction) {
    const mensagemContent = interaction.fields.getTextInputValue('mensagem_content').trim();
    const urlImagem = interaction.fields.getTextInputValue('url_imagem').trim();
    const userId = interaction.user.id;

    const config = getUserDivulgacaoConfig(userId) || {};

    config.contentPersonalizado = mensagemContent;

    if (urlImagem) {
        config.imagemUrl = urlImagem;
    }

    setUserDivulgacaoConfig(userId, config);

    await updateMessageConfigPanel(interaction, config, 'Content Definido com Sucesso!');

    return true;
}

async function handleDivulgacaoConfigurarButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_divulgacao_configurar')
        .setTitle('Configurar Sistema de Divulgação')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('tokens_bots')
                    .setLabel('Tokens dos Bots (1 por linha, max 5)')
                    .setPlaceholder('Token1\nToken2\nToken3...')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('servidor_alvo_id')
                    .setLabel('ID do Servidor Alvo')
                    .setPlaceholder('Digite o ID do servidor que será divulgado')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('cargo_alvo_id')
                    .setLabel('ID do Cargo Alvo (Opcional)')
                    .setPlaceholder('Deixe vazio para enviar para todos')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            )
        );
    await interaction.showModal(modal);
    return true;
}

async function handleDivulgacaoIniciarButton(interaction) {
    const config = getUserDivulgacaoConfig(interaction.user.id);

    if (!config || !config.tokens || !config.servidorAlvoId) {
        await interaction.reply({
            content: 'Configure o sistema de divulgação antes de iniciar!',
            ephemeral: true
        });
        return true;
    }

    await interaction.deferReply({ ephemeral: true });

    config.ativo = true;
    setUserDivulgacaoConfig(interaction.user.id, config);

    try {
        await iniciarDivulgacao(
            interaction,
            config.tokens,
            config.servidorAlvoId,
            config.cargoAlvoId || null
        );
    } catch (error) {
        console.error(error);
        await interaction.editReply({
            content: `Erro ao iniciar divulgação: ${error.message}`
        });
    }

    return true;
}

async function handleDivulgacaoVoltarFuncoesButton(interaction) {
    const container = new ContainerBuilder();

    container.setAccentColor(0x8a2be2).addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Painel de Funções\n> Seja bem vindo **${interaction.user.username}** ao painel de multifunções do suf tools!\n\n-# Esse bot está em fase beta, caso encontre algum erro, reporte.`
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
        .setCustomId('funcoes_select')
        .setPlaceholder('Selecione uma ferramenta...')
        .addOptions(
            new StringSelectMenuOptionBuilder().setLabel('Limpar DMs').setDescription('Limpa todas as DMs abertas').setValue('limpar_dms').setEmoji(`${Emojis.get(`limpar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Fechar DMs').setDescription('Fecha todas suas DMs').setValue('fechar_dms').setEmoji(`${Emojis.get(`fechar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Sair de Grupos').setDescription('Sair de todos os grupos DM').setValue('sair_de_grupos').setEmoji(`${Emojis.get(`grupos`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Sair de Servidores').setDescription('Sair de todos servidores').setValue('limpar_servidores').setEmoji(`${Emojis.get(`sair`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Remover Amizades').setDescription('Remover todos amigos').setValue('remover_amizades').setEmoji(`${Emojis.get(`amigos`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Clonar Site').setDescription('Clona um site a partir da URL').setValue('clonar_site').setEmoji(`${Emojis.get(`site`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Limpar Servidores').setDescription('Limpa mensagens de servidores específicos').setValue('limpar_mensagens_servidores').setEmoji(`${Emojis.get(`limpeza`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Farm Call').setDescription('Entra em um canal de voz para farmar call').setValue('farm_call').setEmoji(`${Emojis.get(`conectar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Flodar Canais').setDescription('Envia mensagens em massa nos canais').setValue('flodar_canais').setEmoji(`${Emojis.get(`mensagem`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Extrair Mensagens').setDescription('Extrai mensagens de um canal para outro').setValue('extrair_mensagens').setEmoji(`${Emojis.get(`extrair`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Alternar Status').setDescription('Alterna entre múltiplos status').setValue('alternar_status').setEmoji(`${Emojis.get(`alternar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Divulgação').setDescription('Sistema de divulgação em massa via DM').setValue('divulgacao').setEmoji(`${Emojis.get(`dm`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Backup Mensagens').setDescription('Gera transcript de mensagens da DM').setValue('backup_mensagens').setEmoji(`${Emojis.get(`backup`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Remover OAuth2').setDescription('Remova todas as verificações de Auth da sua conta').setValue('remover_oauth2').setEmoji(`${Emojis.get(`nuvemNegative`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Rich Presence').setDescription('Configure seu status personalizado com RPC').setValue('rich_presence').setEmoji(`${Emojis.get(`rich`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Auto Bump').setDescription('Sistema automático de bump a cada 2 horas').setValue('auto_bump').setEmoji(`${Emojis.get('time')}`)
            
                );
  
    const rowSelect = new ActionRowBuilder().addComponents(selectMenu);

    const rowButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("clonar_servidor")
            .setLabel("Clonar Servidor")
            .setStyle(2)
            .setEmoji(`${Emojis.get(`clonar`)}`)
    );

    await interaction.update({
        embeds: [],
        components: [rowSelect, rowButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleDivulgacaoVoltarButton(interaction) {
    const container = new ContainerBuilder();

    container.setAccentColor(0x8a2be2).addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Painel de Funções\n> Seja bem vindo **${interaction.user.username}** ao painel de multifunções do strong tools!\n\n-# Esse bot está em fase beta, caso encontre algum erro, reporte.`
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
        .setCustomId('funcoes_select')
        .setPlaceholder('Selecione uma ferramenta...')
        .addOptions(
            new StringSelectMenuOptionBuilder().setLabel('Limpar DMs').setDescription('Limpa todas as DMs abertas').setValue('limpar_dms').setEmoji(`${Emojis.get(`limpar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Fechar DMs').setDescription('Fecha todas suas DMs').setValue('fechar_dms').setEmoji(`${Emojis.get(`fechar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Sair de Grupos').setDescription('Sair de todos os grupos DM').setValue('sair_de_grupos').setEmoji(`${Emojis.get(`grupos`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Sair de Servidores').setDescription('Sair de todos servidores').setValue('limpar_servidores').setEmoji(`${Emojis.get(`sair`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Remover Amizades').setDescription('Remover todos amigos').setValue('remover_amizades').setEmoji(`${Emojis.get(`amigos`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Clonar Site').setDescription('Clona um site a partir da URL').setValue('clonar_site').setEmoji(`${Emojis.get(`site`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Limpar Servidores').setDescription('Limpa mensagens de servidores específicos').setValue('limpar_mensagens_servidores').setEmoji(`${Emojis.get(`limpeza`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Farm Call').setDescription('Entra em um canal de voz para farmar call').setValue('farm_call').setEmoji(`${Emojis.get(`conectar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Flodar Canais').setDescription('Envia mensagens em massa nos canais').setValue('flodar_canais').setEmoji(`${Emojis.get(`mensagem`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Extrair Mensagens').setDescription('Extrai mensagens de um canal para outro').setValue('extrair_mensagens').setEmoji(`${Emojis.get(`extrair`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Alternar Status').setDescription('Alterna entre múltiplos status').setValue('alternar_status').setEmoji(`${Emojis.get(`alternar`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Divulgação').setDescription('Sistema de divulgação em massa via DM').setValue('divulgacao').setEmoji(`${Emojis.get(`dm`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Backup Mensagens').setDescription('Gera transcript de mensagens da DM').setValue('backup_mensagens').setEmoji(`${Emojis.get(`backup`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Remover OAuth2').setDescription('Remova todas as verificações de Auth da sua conta').setValue('remover_oauth2').setEmoji(`${Emojis.get(`nuvemNegative`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Rich Presence').setDescription('Configure seu status personalizado com RPC').setValue('rich_presence').setEmoji(`${Emojis.get(`rich`)}`),
            new StringSelectMenuOptionBuilder().setLabel('Auto Bump').setDescription('Sistema automático de bump a cada 2 horas').setValue('auto_bump').setEmoji(`${Emojis.get('time')}`),
            new StringSelectMenuOptionBuilder().setLabel('Criar Servidor com IA').setDescription('Crie um servidor usando inteligência artificial').setValue('criar_servidor_ia').setEmoji(`${Emojis.get('configurar') || '🤖'}`)
                );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(selectMenu)
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("clonar_servidor")
                .setLabel("Clonar Servidor")
                .setStyle(2)
                .setEmoji(`${Emojis.get(`clonar`)}`)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId("voltar_painel_principal")
            .setEmoji(`${Emojis.get(`voltar`)}`)
            .setStyle(2)
    );

    await interaction.update({
        embeds: [],
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleDivulgacaoResetButton(interaction) {
    clearUserTemporario(interaction.user.id);
    const container = createMainPanelContainer(interaction, null);

    await interaction.update({
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleDivulgacaoLimparConfigButton(interaction) {
    clearUserTemporario(interaction.user.id);
    const container = createMainPanelContainer(interaction, null);

    await interaction.update({
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    await interaction.followUp({
        content: 'Configurações resetadas com sucesso!',
        flags: [MessageFlags.Ephemeral]
    });

    return true;
}

async function handleDivulgacaoEditarMensagemButton(interaction) {
    const config = getUserDivulgacaoConfig(interaction.user.id) || {};
    await updateMessageConfigPanel(interaction, config);
    return true;
}

async function handleDivulgacaoDefinirContentButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_divulgacao_content')
        .setTitle('Definir Mensagem de Divulgação')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('mensagem_content')
                    .setLabel('Defina uma mensagem')
                    .setPlaceholder('Coloque sua mensagem aqui')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('url_imagem')
                    .setLabel('URL da imagem')
                    .setPlaceholder('Defina a url da imagem (opcional)')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            )
        );
    await interaction.showModal(modal);
    return true;
}

async function handleDivulgacaoDefinirEmbedButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_divulgacao_embed')
        .setTitle('Definir Embed de Divulgação')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('embed_author')
                    .setLabel('Author (Opcional)')
                    .setPlaceholder('Nome do author')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('embed_titulo')
                    .setLabel('Título (Opcional)')
                    .setPlaceholder('Coloque o título da sua embed')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('embed_descricao')
                    .setLabel('Descrição')
                    .setPlaceholder('Coloque a descrição da sua embed')
                    .setStyle(TextInputStyle.Paragraph)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('embed_footer')
                    .setLabel('Footer (Opcional)')
                    .setPlaceholder('Texto do footer')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('embed_cor')
                    .setLabel('Cor Hexadecimal (Opcional)')
                    .setPlaceholder('#FF0000 ou FF0000')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(false)
            )
        );
    await interaction.showModal(modal);
    return true;
}

async function handleDivulgacaoLimparContentButton(interaction) {
    await interaction.deferUpdate();

    clearUserContent(interaction.user.id);

    const config = getUserDivulgacaoConfig(interaction.user.id) || {};

    delete config.contentPersonalizado;
    delete config.imagemUrl;

    setUserDivulgacaoConfig(interaction.user.id, config);

    await updateMessageConfigPanel(interaction, config, 'Content Limpo com Sucesso!', true);

    return true;
}

async function handleDivulgacaoLimparEmbedButton(interaction) {
    await interaction.deferUpdate();

    clearUserEmbed(interaction.user.id);

    const config = getUserDivulgacaoConfig(interaction.user.id) || {};

    delete config.embedPersonalizado;

    setUserDivulgacaoConfig(interaction.user.id, config);

    await updateMessageConfigPanel(interaction, config, 'Embed Limpo com Sucesso!', true);

    return true;
}

async function handleDivulgacaoVoltarPainelButton(interaction) {
    const config = getUserDivulgacaoConfig(interaction.user.id);
    const container = createMainPanelContainer(interaction, config);

    await interaction.update({
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleDivulgacaoBotoesButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_divulgacao_botoes')
        .setTitle('Adicionar Botão')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('botao_nome')
                    .setLabel('Nome do botão')
                    .setPlaceholder('Coloque aqui o nome do botão')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            ),
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('botao_url')
                    .setLabel('URL do botão')
                    .setPlaceholder('Coloque aqui a url do botão')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            )
        );
    await interaction.showModal(modal);
    return true;
}

async function handleDivulgacaoBotoesModal(interaction) {
    const nome = interaction.fields.getTextInputValue('botao_nome').trim();
    const url = interaction.fields.getTextInputValue('botao_url').trim();
    const userId = interaction.user.id;

    const urlRegex = /^(https?:\/\/)?([\da-z\.-]+)\.([a-z\.]{2,6})([\/\w \.-]*)*\/?$/;
    if (!urlRegex.test(url)) {
        await interaction.reply({
            content: 'Ops! Parece que o botão que você definiu não é um link válido.',
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    const config = getUserDivulgacaoConfig(userId) || {};

    if (!config.botoes) {
        config.botoes = [];
    }

    config.botoes.push({ nome, url });

    setUserDivulgacaoConfig(userId, config);

    await updateMessageConfigPanel(interaction, config, `Botão "${nome}" adicionado com sucesso!`);

    return true;
}

async function handleDivulgacaoLimparBotoesButton(interaction) {
    await interaction.deferUpdate();

    clearUserBotoes(interaction.user.id);

    const config = getUserDivulgacaoConfig(interaction.user.id) || {};

    delete config.botoes;

    setUserDivulgacaoConfig(interaction.user.id, config);

    await updateMessageConfigPanel(interaction, config, 'Botões Limpos com Sucesso!', true);

    return true;
}

async function handleDivulgacaoDefinirCorButton(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_divulgacao_cor')
        .setTitle('Definir Cor da Embed')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('embed_cor')
                    .setLabel('Cor em Hexadecimal')
                    .setPlaceholder('#FF0000 ou FF0000')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            )
        );
    await interaction.showModal(modal);
    return true;
}

async function handleDivulgacaoCorModal(interaction) {
    let cor = interaction.fields.getTextInputValue('embed_cor').trim();
    const userId = interaction.user.id;

    if (cor.startsWith('#')) {
        cor = cor.substring(1);
    }

    if (!/^[0-9A-Fa-f]{6}$/.test(cor)) {
        await interaction.reply({
            content: 'Cor inválida! Use formato hexadecimal (Ex: #FF0000 ou FF0000)',
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    const config = getUserDivulgacaoConfig(userId) || {};

    if (!config.embedPersonalizado) {
        await interaction.reply({
            content: 'Configure a embed antes de definir a cor!',
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    config.embedPersonalizado.cor = parseInt(cor, 16);

    setUserDivulgacaoConfig(userId, config);

    await updateMessageConfigPanel(interaction, config, 'Cor da Embed Definida com Sucesso!');

    return true;
}

async function handleDivulgacaoSelect(interaction) {
    const config = getUserDivulgacaoConfig(interaction.user.id);
    const container = createMainPanelContainer(interaction, config);

    await interaction.update({
        components: [container.toJSON()],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });
    return true;
}

async function handleDivulgacaoPreviewButton(interaction) {
    await interaction.deferReply({ ephemeral: true });

    const config = getUserDivulgacaoConfig(interaction.user.id) || {};

    const messageData = {
        content: config.contentPersonalizado || undefined,
        components: config.botoes && config.botoes.length > 0 ? [
            new ActionRowBuilder().addComponents(
                ...config.botoes.map(botao =>
                    new ButtonBuilder()
                        .setLabel(botao.nome)
                        .setURL(botao.url)
                        .setStyle(5)
                )
            )
        ] : undefined
    };

    if (config.embedPersonalizado) {
        const embedData = {
            author: config.embedPersonalizado.author ? { name: config.embedPersonalizado.author } : undefined,
            title: config.embedPersonalizado.titulo || undefined,
            description: config.embedPersonalizado.descricao,
            footer: config.embedPersonalizado.footer ? { text: config.embedPersonalizado.footer } : undefined,
            image: config.embedPersonalizado.imagem ? { url: config.embedPersonalizado.imagem } : undefined,
            color: config.embedPersonalizado.cor || undefined
        };
        messageData.embeds = [embedData];
    }

    if (config.imagemUrl && !config.embedPersonalizado) {
        try {
            const axios = require('axios');
            const imageResponse = await axios.get(config.imagemUrl, { responseType: 'arraybuffer' });
            const imageBuffer = Buffer.from(imageResponse.data);
            const imageName = config.imagemUrl.split('/').pop().split('?')[0] || 'image.png';

            messageData.files = [{
                attachment: imageBuffer,
                name: imageName
            }];
        } catch (error) {
            console.error('Erro ao baixar imagem para preview:', error.message);
            if (!messageData.content) {
                messageData.content = config.imagemUrl;
            } else {
                messageData.content += `\n${config.imagemUrl}`;
            }
        }
    }

    await interaction.editReply(messageData);

    return true;
}

module.exports = {
    iniciarDivulgacao,
    pararDivulgacao,
    handleDivulgacaoConfigModal,
    handleDivulgacaoContentModal,
    handleDivulgacaoEmbedModal,
    handleDivulgacaoBotoesModal,
    handleDivulgacaoCorModal,

    handleDivulgacaoConfigurarButton,
    handleDivulgacaoIniciarButton,
    handleDivulgacaoVoltarButton,
    handleDivulgacaoResetButton,
    handleDivulgacaoEditarMensagemButton,
    handleDivulgacaoDefinirContentButton,
    handleDivulgacaoDefinirEmbedButton,
    handleDivulgacaoLimparContentButton,
    handleDivulgacaoLimparEmbedButton,
    handleDivulgacaoBotoesButton,
    handleDivulgacaoLimparBotoesButton,
    
    handleDivulgacaoVoltarPainelButton,
    handleDivulgacaoSelect,
    handleDivulgacaoPreviewButton,
    handleDivulgacaoLimparConfigButton,

    handleDivulgacaoVoltarFuncoesButton
};