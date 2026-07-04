const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags, UserSelectMenuBuilder, LabelBuilder } = require('discord.js');
const { getUserRichConfig, startRichPresence, stopRichPresence, isRichPresenceActive } = require('./richPresenceManager');
const { Emojis } = require('../DataBaseJson');
const config = require('../config.json');

async function handleAdminRpcButton(interaction) {
    if (!config.ownerId.includes(interaction.user.id)) {
        await interaction.reply({
            content: 'Apenas administradores podem usar esta função!',
            ephemeral: true
        });
        return true;
    }

    const modal = new ModalBuilder()
        .setTitle('Gerenciar RPC')
        .setCustomId('modal_admin_rpc_select');

    modal.addLabelComponents(
        new LabelBuilder()
            .setLabel('Usuário')
            .setUserSelectMenuComponent(
                new UserSelectMenuBuilder()
                    .setCustomId('admin_rpc_user_select')
                    .setRequired(true)
            )
    );

    await interaction.showModal(modal);
    return true;
}

async function handleAdminRpcSelectModal(interaction) {
    if (!config.ownerId.includes(interaction.user.id)) {
        await interaction.reply({
            content: 'Apenas administradores podem usar esta função!',
            ephemeral: true
        });
        return true;
    }

    const selectedUsers = interaction.fields.fields.get('admin_rpc_user_select')?.users;
    const selectedUserId = selectedUsers ? Array.from(selectedUsers.keys())[0] : null;
    
    if (!selectedUserId) {
        await interaction.reply({
            content: 'Nenhum usuário foi selecionado!',
            ephemeral: true
        });
        return true;
    }

    const userConfig = getUserRichConfig(selectedUserId);
    
    if (!userConfig) {
        await interaction.reply({
            content: `O usuário <@${selectedUserId}> não possui nenhum RPC registrado!`,
            ephemeral: true
        });
        return true;
    }

    await interaction.deferUpdate();
    await showAdminRpcPanel(interaction, selectedUserId);
    return true;
}

async function showAdminRpcPanel(interaction, targetUserId) {
    const userConfig = getUserRichConfig(targetUserId);
    const isActive = isRichPresenceActive(targetUserId);
    const targetUser = await interaction.client.users.fetch(targetUserId).catch(() => null);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    const timeDisplay = userConfig?.startTimestamp 
        ? `<t:${Math.floor(userConfig.startTimestamp / 1000)}:R>`
        : 'Não iniciado';

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciar RPC - ${targetUser?.username || 'Usuário'}\n\n**Status**: ${isActive ? '🟢 Ativo' : '🔴 Inativo'}\n**Título**: ${userConfig?.titulo || 'Não configurado'}\n**Descrição**: ${userConfig?.descricao || 'Não configurado'}\n**Imagem**: ${userConfig?.imageUrl ? 'Configurado' : 'Não configurado'}\n**Tempo iniciado**: ${timeDisplay}\n**Botões**: ${userConfig?.buttons?.length || 0}/2`
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: targetUser?.displayAvatarURL() || interaction.client.user.displayAvatarURL() }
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
                .setCustomId(`admin_rpc_ligar_${targetUserId}`)
                .setLabel('Ligar RPC')
                .setStyle(3)
                .setDisabled(isActive),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_reiniciar_${targetUserId}`)
                .setLabel('Reiniciar RPC')
                .setStyle(1)
                .setDisabled(!isActive),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_parar_${targetUserId}`)
                .setLabel('Parar RPC')
                .setStyle(4)
                .setDisabled(!isActive)
        )
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`admin_rpc_config_${targetUserId}`)
                .setLabel('Configurar')
                .setEmoji(`${Emojis.get('configurar')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_botoes_${targetUserId}`)
                .setLabel('Config Botões')
                .setEmoji(`${Emojis.get('button')}`)
                .setStyle(2),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_tempo_${targetUserId}`)
                .setLabel('Gerenciar Tempo')
                .setEmoji(`${Emojis.get('time')}`)
                .setStyle(2)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('voltar_config_admin')
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.editReply({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });
}

async function handleAdminRpcAction(interaction, action, targetUserId) {
    if (!config.ownerId.includes(interaction.user.id)) {
        await interaction.reply({
            content: 'Apenas administradores podem usar esta função!',
            ephemeral: true
        });
        return true;
    }

    const userConfig = getUserRichConfig(targetUserId);
    
    if (!userConfig && action !== 'config') {
        await interaction.reply({
            content: 'Usuário não possui RPC configurado!',
            ephemeral: true
        });
        return true;
    }

    if (action === 'ligar') {
        const { loadTokens } = require('./tokenManager');
        const tokens = loadTokens();

        if (!tokens[targetUserId]) {
            await interaction.reply({
                content: 'Token do usuário não encontrado!',
                ephemeral: true
            });
            return true;
        }

        await interaction.deferUpdate();

        try {
            await startRichPresence(targetUserId, tokens[targetUserId], userConfig);
            await showAdminRpcPanel(interaction, targetUserId);
            await interaction.followUp({
                content: '**RPC ligado com sucesso!**',
                ephemeral: true
            });
        } catch (error) {
            await interaction.followUp({
                content: `**Erro ao ligar RPC:** ${error.message}`,
                ephemeral: true
            });
        }
    } else if (action === 'parar') {
        await interaction.deferUpdate();
        await stopRichPresence(targetUserId);
        await showAdminRpcPanel(interaction, targetUserId);
        await interaction.followUp({
            content: '**RPC parado com sucesso!**',
            ephemeral: true
        });
    } else if (action === 'reiniciar') {
        const { loadTokens } = require('./tokenManager');
        const { restartRichPresence } = require('./richPresenceManager');
        const tokens = loadTokens();

        if (!tokens[targetUserId]) {
            await interaction.reply({
                content: 'Token do usuário não encontrado!',
                ephemeral: true
            });
            return true;
        }

        await interaction.deferUpdate();

        try {
            await restartRichPresence(targetUserId, tokens[targetUserId]);
            await showAdminRpcPanel(interaction, targetUserId);
            await interaction.followUp({
                content: '**RPC reiniciado com sucesso!**',
                ephemeral: true
            });
        } catch (error) {
            await interaction.followUp({
                content: `**Erro ao reiniciar RPC:** ${error.message}`,
                ephemeral: true
            });
        }
    } else if (action === 'config') {
        const modal = new ModalBuilder()
            .setCustomId(`modal_admin_rpc_config_${targetUserId}`)
            .setTitle('Configurar RPC do Usuário');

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

        if (userConfig) {
            if (userConfig.imageUrl) imageUrlInput.setValue(userConfig.imageUrl);
            if (userConfig.titulo) tituloInput.setValue(userConfig.titulo);
            if (userConfig.descricao) descricaoInput.setValue(userConfig.descricao);
        }

        modal.addComponents(
            new ActionRowBuilder().addComponents(imageUrlInput),
            new ActionRowBuilder().addComponents(tituloInput),
            new ActionRowBuilder().addComponents(descricaoInput)
        );

        await interaction.showModal(modal);
    } else if (action === 'botoes') {
        await handleAdminRpcBotoesPanel(interaction, targetUserId);
    } else if (action === 'tempo') {
        await handleAdminRpcTempoPanel(interaction, targetUserId);
    }

    return true;
}

async function handleAdminRpcConfigModal(interaction, targetUserId) {
    if (!config.ownerId.includes(interaction.user.id)) {
        await interaction.reply({
            content: 'Apenas administradores podem usar esta função!',
            ephemeral: true
        });
        return true;
    }

    const imageUrl = interaction.fields.getTextInputValue('image_url').trim();
    
    try {
        new URL(imageUrl);
    } catch (error) {
        await interaction.reply({
            content: '**Erro:** O link da imagem fornecido não é válido.',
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

    const configData = {
        imageUrl: imageUrl,
        titulo: interaction.fields.getTextInputValue('titulo').trim(),
        descricao: interaction.fields.getTextInputValue('descricao').trim()
    };

    const { setUserRichConfig } = require('./richPresenceManager');
    setUserRichConfig(targetUserId, configData);

    await interaction.deferUpdate();
    await showAdminRpcPanel(interaction, targetUserId);
    await interaction.followUp({
        content: '**Configuração salva com sucesso!**',
        ephemeral: true
    });

    return true;
}

async function handleAdminRpcBotoesPanel(interaction, targetUserId) {
    const { getUserButtons } = require('./richPresenceManager');
    const { StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
    const buttons = getUserButtons(targetUserId);
    const buttonCount = buttons.length;
    const targetUser = await interaction.client.users.fetch(targetUserId).catch(() => null);

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciar Botões RPC - ${targetUser?.username || 'Usuário'}\n\n**Botões criados**: \`${buttonCount}/2\``
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: targetUser?.displayAvatarURL() || interaction.client.user.displayAvatarURL() }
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
            .setCustomId(`admin_rpc_editar_botao_select_${targetUserId}`)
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
                .setCustomId(`admin_rpc_criar_botao_${targetUserId}`)
                .setLabel('Criar Botão')
                .setEmoji(`${Emojis.get('button')}`)
                .setStyle(3)
                .setDisabled(buttonCount >= 2),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_remover_botao_${targetUserId}`)
                .setLabel('Remover Botão')
                .setEmoji(`${Emojis.get('lixeira')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_resetar_botoes_${targetUserId}`)
                .setLabel('Resetar Configs')
                .setEmoji(`${Emojis.get('resetar')}`)
                .setStyle(4)
                .setDisabled(buttonCount === 0)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`voltar_admin_rpc_${targetUserId}`)
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.update({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });
}

async function handleAdminRpcTempoPanel(interaction, targetUserId) {
    const userConfig = getUserRichConfig(targetUserId);
    const targetUser = await interaction.client.users.fetch(targetUserId).catch(() => null);

    const timeDisplay = userConfig?.startTimestamp 
        ? `<t:${Math.floor(userConfig.startTimestamp / 1000)}:F>`
        : 'Não iniciado';

    const container = new ContainerBuilder();
    container.setAccentColor(0x8a2be2);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Gerenciar Tempo RPC - ${targetUser?.username || 'Usuário'}\n\n**Tempo atual**: ${timeDisplay}`
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: targetUser?.displayAvatarURL() || interaction.client.user.displayAvatarURL() }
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
                .setCustomId(`admin_rpc_adicionar_tempo_${targetUserId}`)
                .setLabel('Adicionar Tempo')
                .setEmoji(`${Emojis.get('time')}`)
                .setStyle(3),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_remover_tempo_${targetUserId}`)
                .setLabel('Remover Tempo')
                .setEmoji(`${Emojis.get('time')}`)
                .setStyle(4),
            new ButtonBuilder()
                .setCustomId(`admin_rpc_setar_tempo_${targetUserId}`)
                .setLabel('Setar Tempo')
                .setEmoji(`${Emojis.get('time')}`)
                .setStyle(2)
        )
    );

    const voltarButton = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`voltar_admin_rpc_${targetUserId}`)
            .setEmoji(`${Emojis.get('voltar')}`)
            .setStyle(2)
    );

    await interaction.update({
        components: [container.toJSON(), voltarButton],
        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
    });
}

async function handleAdminRpcTempoAction(interaction, action, targetUserId) {
    if (!config.ownerId.includes(interaction.user.id)) {
        await interaction.reply({
            content: 'Apenas administradores podem usar esta função!',
            ephemeral: true
        });
        return true;
    }

    const modal = new ModalBuilder()
        .setCustomId(`modal_admin_rpc_tempo_${action}_${targetUserId}`)
        .setTitle(`${action === 'adicionar' ? 'Adicionar' : action === 'remover' ? 'Remover' : 'Setar'} Tempo`);

    const timeInput = new TextInputBuilder()
        .setCustomId('time_value')
        .setLabel('Tempo em horas')
        .setPlaceholder('Ex: 24')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

    modal.addComponents(
        new ActionRowBuilder().addComponents(timeInput)
    );

    await interaction.showModal(modal);
    return true;
}

async function handleAdminRpcTempoModal(interaction, action, targetUserId) {
    if (!config.ownerId.includes(interaction.user.id)) {
        await interaction.reply({
            content: 'Apenas administradores podem usar esta função!',
            ephemeral: true
        });
        return true;
    }

    const timeValue = interaction.fields.getTextInputValue('time_value').trim();
    const numValue = parseFloat(timeValue);

    if (isNaN(numValue) || numValue <= 0) {
        await interaction.reply({
            content: '**Erro:** Valor inválido! Digite um número positivo.',
            ephemeral: true
        });
        return true;
    }

    const maxHours = 876000;
    if (numValue > maxHours) {
        await interaction.reply({
            content: `**Erro:** O valor máximo permitido é ${maxHours} horas (100 anos).\n-# O Rich Presence não suporta valores maiores que isso.`,
            ephemeral: true
        });
        return true;
    }

    const fs = require('fs');
    const path = require('path');
    const configPath = path.join(__dirname, '../DataBaseJson/RichConfigs.json');
    
    const configs = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    
    if (!configs[targetUserId]) {
        await interaction.reply({
            content: 'Usuário não possui RPC configurado!',
            ephemeral: true
        });
        return true;
    }

    const hoursInMs = numValue * 60 * 60 * 1000;
    const now = Date.now();

    if (action === 'adicionar') {
        const currentTimestamp = configs[targetUserId].startTimestamp || now;
        const newTimestamp = currentTimestamp - hoursInMs;
        
        if (now - newTimestamp > maxHours * 60 * 60 * 1000) {
            await interaction.reply({
                content: `**Erro:** O tempo total não pode exceder ${maxHours} horas (100 anos).\n-# O Rich Presence não suporta valores maiores que isso.`,
                ephemeral: true
            });
            return true;
        }
        
        configs[targetUserId].startTimestamp = newTimestamp;
    } else if (action === 'remover') {
        const currentTimestamp = configs[targetUserId].startTimestamp || now;
        const newTimestamp = currentTimestamp + hoursInMs;
        
        if (newTimestamp > now) {
            await interaction.reply({
                content: '**Erro:** Não é possível remover mais tempo do que o usuário possui!',
                ephemeral: true
            });
            return true;
        }
        
        configs[targetUserId].startTimestamp = newTimestamp;
    } else if (action === 'setar') {
        const newTimestamp = now - hoursInMs;
        configs[targetUserId].startTimestamp = newTimestamp;
    }

    fs.writeFileSync(configPath, JSON.stringify(configs, null, 2));

    await interaction.deferUpdate();
    await handleAdminRpcTempoPanel(interaction, targetUserId);
    await interaction.followUp({
        content: `**Tempo ${action === 'adicionar' ? 'adicionado' : action === 'remover' ? 'removido' : 'setado'} com sucesso!**`,
        ephemeral: true
    });

    return true;
}

module.exports = {
    handleAdminRpcButton,
    handleAdminRpcSelectModal,
    handleAdminRpcAction,
    handleAdminRpcConfigModal,
    handleAdminRpcBotoesPanel,
    handleAdminRpcTempoPanel,
    handleAdminRpcTempoAction,
    handleAdminRpcTempoModal,
    showAdminRpcPanel
};
