const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags } = require('discord.js');
const { getUserRichConfig, setUserRichConfig, clearUserRichConfig, startRichPresence, stopRichPresence, isRichPresenceActive } = require('./richPresenceManager');
const { Emojis } = require('../DataBaseJson');

async function handleRichPresenceSelect(interaction) {
    const config = getUserRichConfig(interaction.user.id);
    const isActive = isRichPresenceActive(interaction.user.id);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Rich Presence\nSeja bem vindo **${interaction.user.username}** ao painel de gerenciamento do rich presence ( RPC ).\n\n**Título**\n-# ${config?.titulo || 'Não Configurado'}\n**Descrição**\n-# ${config?.descricao || 'Não Configurado'}\n**Link da Imagem**\n-# ${config?.imageUrl ? 'Configurado' : 'Não configurado'}`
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
                .setCustomId('rpc_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_limpar')
                .setLabel('Limpar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_config_botoes')
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2)
        )
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rpc_ligar')
            .setLabel('Ligar RPC')
            .setStyle(3)
            .setDisabled(!config || isActive),
        new ButtonBuilder()
            .setCustomId('rpc_reiniciar')
            .setLabel('Reiniciar RPC')
            .setStyle(1)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('rpc_parar')
            .setLabel('Parar RPC')
            .setStyle(2)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.update({
        components: [container.toJSON(), actionRow],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRichPresenceConfigurarButton(interaction) {
    const config = getUserRichConfig(interaction.user.id);

    const modal = new ModalBuilder()
        .setCustomId('modal_rpc_config')
        .setTitle('Configurar Rich Presence');

    const imageUrlInput = new TextInputBuilder()
        .setCustomId('image_url')
        .setLabel('Link da Imagem')
        .setPlaceholder('Cole o link da imagem do RPC')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

    const tituloInput = new TextInputBuilder()
        .setCustomId('titulo')
        .setLabel('Título')
        .setPlaceholder('Coloque o título do status')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

    const descricaoInput = new TextInputBuilder()
        .setCustomId('descricao')
        .setLabel('Descrição do RPC')
        .setPlaceholder('Coloque a descrição que irá exibir')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

    if (config) {
        if (config.imageUrl) imageUrlInput.setValue(config.imageUrl);
        if (config.titulo) tituloInput.setValue(config.titulo);
        if (config.descricao) descricaoInput.setValue(config.descricao);
    }

    modal.addComponents(
        new ActionRowBuilder().addComponents(imageUrlInput),
        new ActionRowBuilder().addComponents(tituloInput),
        new ActionRowBuilder().addComponents(descricaoInput)
    );

    await interaction.showModal(modal);
    return true;
}

async function handleRichPresenceConfigModal(interaction) {
    const userId = interaction.user.id;
    const imageUrl = interaction.fields.getTextInputValue('image_url').trim();
    
    try {
        new URL(imageUrl);
    } catch (error) {
        await interaction.reply({
            content: '**Erro:** O link da imagem fornecido não é válido. Por favor, insira uma URL válida.',
            ephemeral: true
        });
        return true;
    }

    if (!imageUrl.startsWith('http://') && !imageUrl.startsWith('https://')) {
        await interaction.reply({
            content: '**Erro:** O link da imagem deve começar com http:// ou https://',
            ephemeral: true
        });
        return true;
    }

    const config = {
        imageUrl: imageUrl,
        titulo: interaction.fields.getTextInputValue('titulo').trim(),
        descricao: interaction.fields.getTextInputValue('descricao').trim()
    };

    setUserRichConfig(userId, config);

    await interaction.deferUpdate();

    const isActive = isRichPresenceActive(userId);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Rich Presence\nSeja bem vindo **${interaction.user.username}** ao painel de gerenciamento do rich presence ( RPC ).\n\n**Título**\n-# ${config?.titulo || 'Não Configurado'}\n**Descrição**\n-# ${config?.descricao || 'Não Configurado'}\n**Link da Imagem**\n-# ${config?.imageUrl ? 'Configurado' : 'Não configurado'}`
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
                .setCustomId('rpc_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_limpar')
                .setLabel('Limpar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_config_botoes')
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2)
        )
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rpc_ligar')
            .setLabel('Ligar RPC')
            .setStyle(3)
            .setDisabled(isActive),
        new ButtonBuilder()
            .setCustomId('rpc_reiniciar')
            .setLabel('Reiniciar RPC')
            .setStyle(1)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('rpc_parar')
            .setLabel('Parar RPC')
            .setStyle(2)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRichPresenceLimparButton(interaction) {
    const userId = interaction.user.id;
    await stopRichPresence(userId);
    clearUserRichConfig(userId);

    await interaction.deferUpdate();

    const isActive = isRichPresenceActive(userId);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Rich Presence\nSeja bem vindo **${interaction.user.username}** ao painel de gerenciamento do rich presence ( RPC ).\n\n**Título**\n-# Não Configurado\n**Descrição**\n-# Não Configurado\n**Link da Imagem**\n-# Não configurado`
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
                .setCustomId('rpc_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_limpar')
                .setLabel('Limpar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_config_botoes')
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2)
        )
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rpc_ligar')
            .setLabel('Ligar RPC')
            .setStyle(3)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('rpc_reiniciar')
            .setLabel('Reiniciar RPC')
            .setStyle(1)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('rpc_parar')
            .setLabel('Parar RPC')
            .setStyle(2)
            .setDisabled(true),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRichPresencePararButton(interaction) {
    const userId = interaction.user.id;
    await stopRichPresence(userId);

    await interaction.deferUpdate();

    const config = getUserRichConfig(userId);
    const isActive = isRichPresenceActive(userId);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Rich Presence\nSeja bem vindo **${interaction.user.username}** ao painel de gerenciamento do rich presence ( RPC ).\n\n**Título**\n-# ${config?.titulo || 'Não Configurado'}\n**Descrição**\n-# ${config?.descricao || 'Não Configurado'}\n**Link da Imagem**\n-# ${config?.imageUrl ? 'Configurado' : 'Não configurado'}`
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
                .setCustomId('rpc_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_limpar')
                .setLabel('Limpar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_config_botoes')
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2)
        )
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rpc_ligar')
            .setLabel('Ligar RPC')
            .setStyle(3)
            .setDisabled(!config || isActive),
        new ButtonBuilder()
            .setCustomId('rpc_reiniciar')
            .setLabel('Reiniciar RPC')
            .setStyle(1)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('rpc_parar')
            .setLabel('Parar RPC')
            .setStyle(2)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    await interaction.followUp({
        content: '**RPC parado com sucesso!**',
        ephemeral: true
    });

    return true;
}

async function handleRichPresenceLigarButton(interaction) {
    const userId = interaction.user.id;
    const config = getUserRichConfig(userId);

    if (!config) {
        await interaction.reply({
            content: 'Você precisa configurar o RPC antes de ligar!',
            ephemeral: true
        });
        return true;
    }

    const { loadTokens } = require('./tokenManager');
    const tokens = loadTokens();

    if (!tokens[userId]) {
        await interaction.reply({
            content: 'Token não encontrado!',
            ephemeral: true
        });
        return true;
    }

    await interaction.deferUpdate();

    try {
        await startRichPresence(userId, tokens[userId], config);
    } catch (error) {
        await interaction.followUp({
            content: `**Erro ao iniciar RPC:**\n${error.message.includes('invalid token') || error.message.includes('TOKEN_INVALID') ? 'Token inválido! Configure um token válido.' : error.message}`,
            ephemeral: true
        });
        return true;
    }

    const isActive = isRichPresenceActive(userId);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Rich Presence\nSeja bem vindo **${interaction.user.username}** ao painel de gerenciamento do rich presence ( RPC ).\n\n**Título**\n-# ${config?.titulo || 'Não Configurado'}\n**Descrição**\n-# ${config?.descricao || 'Não Configurado'}\n**Link da Imagem**\n-# ${config?.imageUrl ? 'Configurado' : 'Não configurado'}`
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
                .setCustomId('rpc_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_limpar')
                .setLabel('Limpar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_config_botoes')
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2)
        )
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rpc_ligar')
            .setLabel('Ligar RPC')
            .setStyle(3)
            .setDisabled(isActive),
        new ButtonBuilder()
            .setCustomId('rpc_reiniciar')
            .setLabel('Reiniciar RPC')
            .setStyle(1)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('rpc_parar')
            .setLabel('Parar RPC')
            .setStyle(2)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    await interaction.followUp({
        content: '**RPC ligado com sucesso!**',
        ephemeral: true
    });

    return true;
}

async function handleRichPresenceReiniciarButton(interaction) {
    const userId = interaction.user.id;
    const config = getUserRichConfig(userId);

    if (!config) {
        await interaction.reply({
            content: 'Você precisa configurar o RPC antes de reiniciar!',
            ephemeral: true
        });
        return true;
    }

    const { loadTokens } = require('./tokenManager');
    const tokens = loadTokens();

    if (!tokens[userId]) {
        await interaction.reply({
            content: 'Token não encontrado!',
            ephemeral: true
        });
        return true;
    }

    await interaction.deferUpdate();

    const { restartRichPresence } = require('./richPresenceManager');
    try {
        await restartRichPresence(userId, tokens[userId]);
    } catch (error) {
        await interaction.followUp({
            content: `**Erro ao reiniciar RPC:**\n${error.message.includes('invalid token') || error.message.includes('TOKEN_INVALID') ? 'Token inválido! Configure um token válido.' : error.message}`,
            ephemeral: true
        });
        return true;
    }

    const isActive = isRichPresenceActive(userId);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Rich Presence\nSeja bem vindo **${interaction.user.username}** ao painel de gerenciamento do rich presence ( RPC ).\n\n**Título**\n-# ${config?.titulo || 'Não Configurado'}\n**Descrição**\n-# ${config?.descricao || 'Não Configurado'}\n**Link da Imagem**\n-# ${config?.imageUrl ? 'Configurado' : 'Não configurado'}`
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
                .setCustomId('rpc_configurar')
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_limpar')
                .setLabel('Limpar Configs')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId('rpc_config_botoes')
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2)
        )
    );

    const actionRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('rpc_ligar')
            .setLabel('Ligar RPC')
            .setStyle(3)
            .setDisabled(isActive),
        new ButtonBuilder()
            .setCustomId('rpc_reiniciar')
            .setLabel('Reiniciar RPC')
            .setStyle(1)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('rpc_parar')
            .setLabel('Parar RPC')
            .setStyle(2)
            .setDisabled(!isActive),
        new ButtonBuilder()
            .setCustomId('voltar_funcoes')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), actionRow],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    await interaction.followUp({
        content: '**RPC reiniciado com sucesso! O tempo de início foi mantido.**',
        ephemeral: true
    });

    return true;
}

async function handleRpcConfigBotoesButton(interaction) {
    const { getUserButtons } = require('./richPresenceManager');
    const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
    const buttons = getUserButtons(interaction.user.id);
    const buttonCount = buttons.length;

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Criar botões RPC\n\nOlá **${interaction.user.username}** ao painel de gerenciamento de botões customizável.\n\n**Status Configurações**\n-# Botões criados: \`${buttonCount}\`\n-# Quantidade máxima: \`${buttonCount}/2\``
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

    if (buttonCount > 0) {
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('rpc_editar_botao_select')
            .setPlaceholder('Selecione um botão para editar...');

        buttons.forEach((btn, index) => {
            selectMenu.addOptions(
                new StringSelectMenuOptionBuilder()
                    .setLabel(btn.nome)
                    .setDescription(btn.url.substring(0, 100))
                    .setValue(`${index}`)
            );
        });

        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(selectMenu)
        );
    }

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpc_criar_botao')
                .setLabel('Criar Botões')
                .setEmoji(`${Emojis.get('button')}`)
                .setStyle(3)
                .setDisabled(buttonCount >= 2),
            new ButtonBuilder()
                .setCustomId('rpc_remover_botao')
                .setLabel('Remover Botão')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0),
            new ButtonBuilder()
                .setCustomId('rpc_resetar_botoes')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('resetar')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_rpc')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.update({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRpcCriarBotaoButton(interaction) {
    const { getUserButtons } = require('./richPresenceManager');
    const buttons = getUserButtons(interaction.user.id);

    if (buttons.length >= 2) {
        await interaction.reply({
            content: 'Ops! Parece que você atingiu o limite de botões criados.\n-# Apague um para poder criar outro',
            ephemeral: true
        });
        return true;
    }

    const modal = new ModalBuilder()
        .setCustomId('modal_rpc_criar_botao')
        .setTitle('Criar Botão RPC');

    const nomeInput = new TextInputBuilder()
        .setCustomId('nome_botao')
        .setLabel('Nome do Botão')
        .setPlaceholder('Digite o nome do botão')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(32)
        .setRequired(true);

    const urlInput = new TextInputBuilder()
        .setCustomId('url_botao')
        .setLabel('Link da URL do Botão')
        .setPlaceholder('https://exemplo.com')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(nomeInput),
        new ActionRowBuilder().addComponents(urlInput)
    );

    await interaction.showModal(modal);
    return true;
}

async function handleRpcCriarBotaoModal(interaction) {
    const { addUserButton, getUserButtons } = require('./richPresenceManager');
    const buttons = getUserButtons(interaction.user.id);

    if (buttons.length >= 2) {
        await interaction.reply({
            content: 'Ops! Parece que você atingiu o limite de botões criados.\n-# Apague um para poder criar outro',
            ephemeral: true
        });
        return true;
    }

    const nome = interaction.fields.getTextInputValue('nome_botao').trim();
    const url = interaction.fields.getTextInputValue('url_botao').trim();

    try {
        new URL(url);
    } catch {
        await interaction.reply({
            content: '**Erro:** O link fornecido não é válido. Por favor, insira uma URL válida.',
            ephemeral: true
        });
        return true;
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        await interaction.reply({
            content: '**Erro:** O link deve começar com http:// ou https://',
            ephemeral: true
        });
        return true;
    }

    addUserButton(interaction.user.id, { nome, url });

    await interaction.deferUpdate();

    const updatedButtons = getUserButtons(interaction.user.id);
    const buttonCount = updatedButtons.length;

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Criar botões RPC\n\nOlá **${interaction.user.username}** ao painel de gerenciamento de botões customizável.\n\n**Status Configurações**\n-# Botões criados: \`${buttonCount}\`\n-# Quantidade máxima: \`${buttonCount}/2\``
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

    if (buttonCount > 0) {
        const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('rpc_editar_botao_select')
            .setPlaceholder('Selecione um botão para editar...');

        updatedButtons.forEach((btn, index) => {
            selectMenu.addOptions(
                new StringSelectMenuOptionBuilder()
                    .setLabel(btn.nome)
                    .setDescription(btn.url.substring(0, 100))
                    .setValue(`${index}`)
            );
        });

        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(selectMenu)
        );
    }

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpc_criar_botao')
                .setLabel('Criar Botões')
                .setEmoji(`${Emojis.get('button')}`)
                .setStyle(3)
                .setDisabled(buttonCount >= 2),
            new ButtonBuilder()
                .setCustomId('rpc_remover_botao')
                .setLabel('Remover Botão')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0),
            new ButtonBuilder()
                .setCustomId('rpc_resetar_botoes')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('resetar')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_rpc')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRpcResetarBotoesButton(interaction) {
    const { clearUserButtons, getUserButtons } = require('./richPresenceManager');
    clearUserButtons(interaction.user.id);

    await interaction.deferUpdate();

    const buttons = getUserButtons(interaction.user.id);
    const buttonCount = buttons.length;

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Criar botões RPC\n\nOlá **${interaction.user.username}** ao painel de gerenciamento de botões customizável.\n\n**Status Configurações**\n-# Botões criados: \`${buttonCount}\`\n-# Quantidade máxima: \`${buttonCount}/2\``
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

    if (buttonCount > 0) {
        const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('rpc_editar_botao_select')
            .setPlaceholder('Selecione um botão para editar...');

        buttons.forEach((btn, index) => {
            selectMenu.addOptions(
                new StringSelectMenuOptionBuilder()
                    .setLabel(btn.nome)
                    .setDescription(btn.url.substring(0, 100))
                    .setValue(`${index}`)
            );
        });

        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(selectMenu)
        );
    }

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpc_criar_botao')
                .setLabel('Criar Botões')
                .setEmoji(`${Emojis.get('button')}`)
                .setStyle(3)
                .setDisabled(buttonCount >= 2),
            new ButtonBuilder()
                .setCustomId('rpc_remover_botao')
                .setLabel('Remover Botão')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0),
            new ButtonBuilder()
                .setCustomId('rpc_resetar_botoes')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('resetar')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_rpc')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRpcEditarBotaoSelect(interaction) {
    const { getUserButtons } = require('./richPresenceManager');
    const buttons = getUserButtons(interaction.user.id);
    const buttonIndex = parseInt(interaction.values[0]);
    const button = buttons[buttonIndex];

    if (!button) {
        await interaction.reply({
            content: 'Botão não encontrado!',
            ephemeral: true
        });
        return true;
    }

    const modal = new ModalBuilder()
        .setCustomId(`modal_rpc_editar_botao_${buttonIndex}`)
        .setTitle('Editar Botão RPC');

    const nomeInput = new TextInputBuilder()
        .setCustomId('nome_botao')
        .setLabel('Nome do Botão')
        .setPlaceholder('Digite o nome do botão')
        .setStyle(TextInputStyle.Short)
        .setMaxLength(32)
        .setValue(button.nome)
        .setRequired(true);

    const urlInput = new TextInputBuilder()
        .setCustomId('url_botao')
        .setLabel('Link da URL do Botão')
        .setPlaceholder('https://exemplo.com')
        .setStyle(TextInputStyle.Short)
        .setValue(button.url)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(nomeInput),
        new ActionRowBuilder().addComponents(urlInput)
    );

    await interaction.showModal(modal);
    return true;
}

async function handleRpcEditarBotaoModal(interaction, buttonIndex) {
    const { updateUserButton, getUserButtons } = require('./richPresenceManager');
    const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');

    const nome = interaction.fields.getTextInputValue('nome_botao').trim();
    const url = interaction.fields.getTextInputValue('url_botao').trim();

    try {
        new URL(url);
    } catch {
        await interaction.reply({
            content: '**Erro:** O link fornecido não é válido. Por favor, insira uma URL válida.',
            ephemeral: true
        });
        return true;
    }

    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        await interaction.reply({
            content: '**Erro:** O link deve começar com http:// ou https://',
            ephemeral: true
        });
        return true;
    }

    updateUserButton(interaction.user.id, buttonIndex, { nome, url });

    await interaction.deferUpdate();

    const buttons = getUserButtons(interaction.user.id);
    const buttonCount = buttons.length;

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Criar botões RPC\n\nOlá **${interaction.user.username}** ao painel de gerenciamento de botões customizável.\n\n**Status Configurações**\n-# Botões criados: \`${buttonCount}\`\n-# Quantidade máxima: \`${buttonCount}/2\``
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

    if (buttonCount > 0) {
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('rpc_editar_botao_select')
            .setPlaceholder('Selecione um botão para editar...');

        buttons.forEach((btn, index) => {
            selectMenu.addOptions(
                new StringSelectMenuOptionBuilder()
                    .setLabel(btn.nome)
                    .setDescription(btn.url.substring(0, 100))
                    .setValue(`${index}`)
            );
        });

        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(selectMenu)
        );
    }

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpc_criar_botao')
                .setLabel('Criar Botões')
                .setStyle(3)
                .setDisabled(buttonCount >= 2),
            new ButtonBuilder()
                .setCustomId('rpc_remover_botao')
                .setLabel('Remover Botão')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0),
            new ButtonBuilder()
                .setCustomId('rpc_resetar_botoes')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('resetar')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_rpc')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleRpcRemoverBotaoButton(interaction) {
    const { getUserButtons } = require('./richPresenceManager');
    const { LabelBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
    const buttons = getUserButtons(interaction.user.id);

    if (buttons.length === 0) {
        await interaction.reply({
            content: 'Você não tem botões criados para remover!',
            ephemeral: true
        });
        return true;
    }

    const modal = new ModalBuilder()
        .setCustomId('modal_rpc_remover_botao')
        .setTitle('Remover Botão RPC');

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('botao_remover_select');

    buttons.forEach((btn, index) => {
        const option = new StringSelectMenuOptionBuilder()
            .setLabel(btn.nome)
            .setDescription(btn.url.substring(0, 100))
            .setValue(`${index}`);
        
        if (index === 0) {
            option.setDefault(true);
        }
        
        selectMenu.addOptions(option);
    });

    modal.addLabelComponents(
        new LabelBuilder()
            .setLabel('Selecione o botão para remover')
            .setStringSelectMenuComponent(selectMenu)
    );

    await interaction.showModal(modal);
    return true;
}

async function handleRpcRemoverBotaoModal(interaction) {
    const { removeUserButton, getUserButtons } = require('./richPresenceManager');
    const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');

    const selectMenuData = interaction.fields.fields.get('botao_remover_select');
    const selectedValue = selectMenuData?.values?.[0];
    
    if (selectedValue === undefined || selectedValue === null) {
        await interaction.reply({
            content: 'Erro ao obter o botão selecionado!',
            ephemeral: true
        });
        return true;
    }
    const buttonIndex = parseInt(selectedValue);

    removeUserButton(interaction.user.id, buttonIndex);

    await interaction.deferUpdate();

    const buttons = getUserButtons(interaction.user.id);
    const buttonCount = buttons.length;

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Criar botões RPC\n\nOlá **${interaction.user.username}** ao painel de gerenciamento de botões customizável.\n\n**Status Configurações**\n-# Botões criados: \`${buttonCount}\`\n-# Quantidade máxima: \`${buttonCount}/2\``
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

    if (buttonCount > 0) {
        const selectMenu = new StringSelectMenuBuilder()
            .setCustomId('rpc_editar_botao_select')
            .setPlaceholder('Selecione um botão para editar...');

        buttons.forEach((btn, index) => {
            selectMenu.addOptions(
                new StringSelectMenuOptionBuilder()
                    .setLabel(btn.nome)
                    .setDescription(btn.url.substring(0, 100))
                    .setValue(`${index}`)
            );
        });

        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(selectMenu)
        );
    }

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('rpc_criar_botao')
                .setLabel('Criar Botões')
                .setEmoji(`${Emojis.get('button')}`)
                .setStyle(3)
                .setDisabled(buttonCount >= 2),
            new ButtonBuilder()
                .setCustomId('rpc_remover_botao')
                .setLabel('Remover Botão')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0),
            new ButtonBuilder()
                .setCustomId('rpc_resetar_botoes')
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('resetar')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_rpc')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });

    return true;
}

async function handleVoltarRpcButton(interaction) {
    return await handleRichPresenceSelect(interaction);
}

module.exports = {
    handleRichPresenceSelect,
    handleRichPresenceConfigurarButton,
    handleRichPresenceConfigModal,
    handleRichPresenceLimparButton,
    handleRichPresencePararButton,
    handleRichPresenceLigarButton,
    handleRichPresenceReiniciarButton,
    handleRpcConfigBotoesButton,
    handleRpcCriarBotaoButton,
    handleRpcCriarBotaoModal,
    handleRpcResetarBotoesButton,
    handleRpcEditarBotaoSelect,
    handleRpcEditarBotaoModal,
    handleRpcRemoverBotaoButton,
    handleRpcRemoverBotaoModal,
    handleVoltarRpcButton
};;



