const { handlePainelTokenButton } = require('../Functions/tokenManager');
const { createGerenciarToolsPanel } = require('../Functions/configManager');
const { toggleMaintenance } = require('../Functions/maintenanceManager');
const { MessageFlags } = require('discord.js');
const { handleClonarServidorButton, stopServerCloner, handleConfirmarClonagemButton, handleCancelarClonagemButton } = require('../Functions/serverCloner');
const { pararAlternancia, handleClearStatusConfig, handleStatusRotatorConfigurar, handleStatusRotatorIniciar, handleStatusRotatorParar, handleStatusRotatorPreview, handleStatusRotatorLimpar } = require('../Functions/statusRotator');
const { stopChannelFlooder } = require('../Functions/channelFlooder');
const { disconnectFromCall, handleVoiceFarmerConfigurar, handleVoiceFarmerIniciar, handleVoiceFarmerParar } = require('../Functions/voiceFarmer');
const { pararDivulgacao, handleDivulgacaoConfigurarButton, handleDivulgacaoIniciarButton, handleDivulgacaoVoltarButton, handleDivulgacaoResetButton, handleDivulgacaoEditarMensagemButton, handleDivulgacaoDefinirContentButton, handleDivulgacaoDefinirEmbedButton, handleDivulgacaoLimparContentButton, handleDivulgacaoLimparEmbedButton, handleDivulgacaoBotoesButton, handleDivulgacaoLimparBotoesButton, handleDivulgacaoVoltarPainelButton, handleDivulgacaoPreviewButton, handleDivulgacaoLimparConfigButton, handleDivulgacaoVoltarFuncoesButton } = require('../Functions/divulgationSystem');
const { stopDMCleaner } = require('../Functions/dmCleaner');
const { stopDMCloser } = require('../Functions/dmCloser');
const { stopFriendRemover } = require('../Functions/friendRemover');
const { stopServerLeaver } = require('../Functions/serverLeaver');
const { stopGroupLeaver } = require('../Functions/groupLeaver');
const { stopMessageExtractor } = require('../Functions/messageExtractor');
const { removeExecution } = require('../Functions/executionManager');
const { stopOAuthRemover } = require('../Functions/oauthRemover');

async function handlePainelButtons(interaction) {
    if (interaction.customId.startsWith('stop_farm_call_')) {
        const userId = interaction.customId.replace('stop_farm_call_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({
                content: 'Você não pode parar a execução de outro usuário.',
                ephemeral: true
            });
            return true;
        }

        await interaction.deferUpdate();
        const stopped = await disconnectFromCall(userId);

        if (stopped) {
            await interaction.editReply({
                content: '**Desconectado do canal de voz com sucesso!**',
                components: []
            });
        } else {
            await interaction.editReply({
                content: 'Nenhuma conexão ativa encontrada.',
                components: []
            });
        }
        return true;
    }

    if (interaction.customId.startsWith('stop_execution_')) {
        const functionName = interaction.customId.replace('stop_execution_', '');
        const userId = interaction.user.id;
        let stopped = false;

        await interaction.deferUpdate();

        if (functionName === 'alternar_status') {
            stopped = await pararAlternancia(userId);
        } else if (functionName === 'flodar_canais') {
            stopped = await stopChannelFlooder(userId, interaction.message.content);
        } else if (functionName === 'farm_call') {
            stopped = await disconnectFromCall(userId);
        }

        if (stopped) {
            removeExecution(userId, functionName);
            await interaction.editReply({
                content: 'Execução parada com sucesso!',
                components: []
            });
        } else {
            await interaction.editReply({
                content: 'Nenhuma execução ativa encontrada.',
                components: []
            });
        }
        return true;
    }

    if (interaction.customId.startsWith('clear_status_config_')) {
        await handleClearStatusConfig(interaction);
    }

    if (interaction.customId.startsWith('stop_status_rotation_')) {
        const userId = interaction.customId.replace('stop_status_rotation_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({
                content: 'Você não pode parar a execução de outro usuário.',
                ephemeral: true
            });
            return true;
        }

        await interaction.deferUpdate();
        const stopped = await pararAlternancia(userId);

        if (stopped) {
            await interaction.editReply({
                content: 'Alternância de status parada com sucesso!',
                components: []
            });
        } else {
            await interaction.editReply({
                content: 'Nenhuma alternância ativa encontrada.',
                components: []
            });
        }
        return true;
    }

    if (interaction.customId.startsWith('stop_flood_')) {
        const parts = interaction.customId.replace('stop_flood_', '').split('_');
        const userId = parts[0];
        const servidorId = parts[1];

        if (interaction.user.id !== userId) {
            await interaction.reply({
                content: 'Você não pode parar a execução de outro usuário.',
                ephemeral: true
            });
            return true;
        }

        await interaction.deferUpdate();
        const stopped = await stopChannelFlooder(userId, servidorId);

        if (stopped) {
            await interaction.editReply({
                content: 'Flood parado com sucesso!',
                components: []
            });
        } else {
            await interaction.editReply({
                content: 'Nenhum flood ativo encontrado.',
                components: []
            });
        }
        return true;
    }

    if (interaction.customId === 'painel_token') {
        return await handlePainelTokenButton(interaction);
    }

    if (interaction.customId === 'painel_resgatar_key') {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');

        const modal = new ModalBuilder()
            .setCustomId('modal_resgatar_key')
            .setTitle('Resgatar Key');

        const keyInput = new TextInputBuilder()
            .setCustomId('key_input')
            .setLabel('Coloque sua Key abaixo')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Insira sua Key aqui')
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(keyInput)
        );

        await interaction.showModal(modal);
        return true;
    }

    if (interaction.customId === 'painel_voltar') {
        const { createMainPanel } = require('../commands/painel');
        const { loadTokens } = require('../Functions/tokenManager');
        const tokens = loadTokens();
        const hasToken = !!tokens[interaction.user.id];
        const container = createMainPanel(interaction, hasToken);

	        await interaction.update({
	            components: [container.toJSON()],
	            flags: [MessageFlags.IsComponentsV2]
	        });
        return true;
    }

    if (interaction.customId === 'clonar_servidor') {
        const { isUserBlacklisted } = require('../Functions/blacklistManager');
        
        if (isUserBlacklisted(interaction.user.id)) {
            await interaction.reply({
                content: 'Você esta banido Suf tools, caso isso seja um erro, contate nossa equipe via https://discord.com/channels/1427004213103300728/1435791077708796056',
                ephemeral: true
            });
            return true;
        }

        const { isFerramentaEmManutencao } = require('../Functions/maintenanceManager');
        const config = require('../config.json');
        const isOwner = config.ownerId.includes(interaction.user.id);

        if (isFerramentaEmManutencao('clonar_servidor') && !isOwner) {
            await interaction.reply({
                content: 'Essa Ferramenta está em manutenção!\n-# Aguarde Finalizar a manutenção, para utilizar.',
                ephemeral: true
            });
            return true;
        }

        return await handleClonarServidorButton(interaction);
    }

    if (interaction.customId === 'divulgacao_configurar') {
        return await handleDivulgacaoConfigurarButton(interaction);
    }

    if (interaction.customId === 'divulgacao_iniciar') {
        return await handleDivulgacaoIniciarButton(interaction);
    }

    if (interaction.customId === 'divulgacao_voltar') {
        return await handleDivulgacaoVoltarButton(interaction);
    }

    if (interaction.customId === 'divulgacao_reset') {
        return await handleDivulgacaoResetButton(interaction);
    }

    if (interaction.customId === 'divulgacao_editar_mensagem') {
        return await handleDivulgacaoEditarMensagemButton(interaction);
    }

    if (interaction.customId === 'divulgacao_definir_content') {
        return await handleDivulgacaoDefinirContentButton(interaction);
    }

    if (interaction.customId === 'divulgacao_limpar_content') {
        return await handleDivulgacaoLimparContentButton(interaction);
    }

    if (interaction.customId === 'divulgacao_definir_embed') {
        return await handleDivulgacaoDefinirEmbedButton(interaction);
    }

    if (interaction.customId === 'divulgacao_limpar_embed') {
        return await handleDivulgacaoLimparEmbedButton(interaction);
    }

    if (interaction.customId === 'divulgacao_voltar_painel') {
        return await handleDivulgacaoVoltarPainelButton(interaction);
    }

    if (interaction.customId === 'divulgacao_botoes') {
        return await handleDivulgacaoBotoesButton(interaction);
    }

    if (interaction.customId === 'divulgacao_limpar_botoes') {
        return await handleDivulgacaoLimparBotoesButton(interaction);
    }



    if (interaction.customId === 'divulgacao_preview') {
        return await handleDivulgacaoPreviewButton(interaction);
    }

    if (interaction.customId === 'divulgacao_limpar_config') {
        return await handleDivulgacaoLimparConfigButton(interaction);
    }



    if (interaction.customId === 'divulgacao_voltar_funcoes') {
        return await handleDivulgacaoVoltarFuncoesButton(interaction);
    }

    if (interaction.customId.startsWith('parar_divulgacao_')) {
        const parts = interaction.customId.replace('parar_divulgacao_', '').split('_');
        const userId = parts[0];
        const servidorId = parts[1];

        if (interaction.user.id !== userId) {
            await interaction.reply({
                content: 'Você não pode parar a execução de outro usuário.',
                ephemeral: true
            });
            return true;
        }

        await interaction.deferUpdate();
        const stopped = await pararDivulgacao(userId, servidorId);

        if (stopped) {
            await interaction.editReply({
                content: '**Divulgação interrompida!**\n\n-# Configurações resetadas.',
                components: []
            });
        } else {
            await interaction.editReply({
                content: 'Nenhuma divulgação ativa encontrada.',
                components: []
            });
        }
        return true;
    }

    if (interaction.customId.startsWith('stop_dm_cleaner_')) {
        const userId = interaction.customId.replace('stop_dm_cleaner_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopDMCleaner(userId);
        removeExecution(userId, 'dm_cleaner');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_dm_closer_')) {
        const userId = interaction.customId.replace('stop_dm_closer_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopDMCloser(userId);
        removeExecution(userId, 'dm_closer');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_friend_remover_')) {
        const userId = interaction.customId.replace('stop_friend_remover_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopFriendRemover(userId);
        removeExecution(userId, 'friend_remover');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_group_leaver_')) {
        const userId = interaction.customId.replace('stop_group_leaver_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopGroupLeaver(userId);
        removeExecution(userId, 'group_leaver');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_server_leaver_')) {
        const userId = interaction.customId.replace('stop_server_leaver_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopServerLeaver(userId);
        removeExecution(userId, 'server_leaver');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_server_cleaner_')) {
        const userId = interaction.customId.replace('stop_server_cleaner_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopServerCleaner(userId);
        removeExecution(userId, 'server_cleaner');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_message_extractor_')) {
        const userId = interaction.customId.replace('stop_message_extractor_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopMessageExtractor(userId);
        removeExecution(userId, 'message_extractor');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('stop_server_cloner_')) {
        const userId = interaction.customId.replace('stop_server_cloner_', '');
        if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Você não pode parar a execução de outro usuário.', ephemeral: true });
            return true;
        }
        await interaction.deferUpdate();
        await stopServerCloner(userId);
        removeExecution(userId, 'server_cloner');
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return true;
    }

    if (interaction.customId.startsWith('confirmar_clonagem_')) {
        return await handleConfirmarClonagemButton(interaction);
    }

    if (interaction.customId === 'cancelar_clonagem') {
        return await handleCancelarClonagemButton(interaction);
    }

    if (interaction.customId === 'config_gerenciar_tools') {
        await interaction.deferUpdate();
        const { container, voltarButton } = createGerenciarToolsPanel(interaction);
        await interaction.editReply({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'config_definicoes') {
        await interaction.deferUpdate();
        const { createLogsPanel } = require('../Functions/logsConfigManager');
        const { container, voltarButton } = createLogsPanel(interaction);
        await interaction.editReply({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'toggle_manutencao') {
        toggleMaintenance();
        const { container, voltarButton } = createGerenciarToolsPanel(interaction);
        await interaction.update({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'toggle_access_mode') {
        const fs = require('fs');
        const path = require('path');
        const configPath = path.join(__dirname, '../config.json');
        const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        
        config.accessMode = config.accessMode === 'public' ? 'key' : 'public';
        fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
        
        // Limpar o cache do configLoader para que a mudança seja refletida imediatamente
        try {
            const { clearConfigCache } = require('../Functions/configLoader');
            clearConfigCache();
        } catch (e) {}

        const { createGerenciarToolsPanel } = require('../Functions/configManager');
        const { container, voltarButton } = createGerenciarToolsPanel(interaction);
        await interaction.update({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'config_criar_keys') {
        await interaction.deferUpdate();
        const { createKeysPanel } = require('../Functions/keysManager');
        const { container, voltarButton } = createKeysPanel(interaction);
        await interaction.editReply({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'config_blacklist') {
        await interaction.deferUpdate();
        const { createBlacklistPanel } = require('../Functions/blacklistHandler');
        const { container, voltarButton } = createBlacklistPanel(interaction);
        await interaction.editReply({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'blacklist_adicionar') {
        const { handleBlacklistAdicionarButton } = require('../Functions/blacklistHandler');
        return await handleBlacklistAdicionarButton(interaction);
    }

    if (interaction.customId === 'blacklist_remover') {
        const { handleBlacklistRemoverButton } = require('../Functions/blacklistHandler');
        return await handleBlacklistRemoverButton(interaction);
    }

    if (interaction.customId === 'blacklist_ver') {
        const { handleBlacklistVerButton } = require('../Functions/blacklistHandler');
        return await handleBlacklistVerButton(interaction);
    }

    if (interaction.customId === 'criar_keys') {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, LabelBuilder, RoleSelectMenuBuilder } = require('discord.js');

        const modal = new ModalBuilder()
            .setCustomId('modal_criar_keys')
            .setTitle('Criar Keys');

        const quantidadeInput = new TextInputBuilder()
            .setCustomId('quantidade_keys')
            .setLabel('Quantas Keys deseja criar?')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Ex: 5')
            .setRequired(true);

        const duracaoInput = new TextInputBuilder()
            .setCustomId('duracao_plano')
            .setLabel('Duração do plano')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('Ex: 1d, 2h, 30m ou 1d 2h 30m')
            .setRequired(true);

        modal.addComponents(
            new ActionRowBuilder().addComponents(quantidadeInput),
            new ActionRowBuilder().addComponents(duracaoInput)
        );

        modal.addLabelComponents(
            new LabelBuilder()
                .setLabel('Cargo que irá receber')
                .setRoleSelectMenuComponent(
                    new RoleSelectMenuBuilder()
                        .setCustomId('cargo_select')
                        .setRequired(true)
                )
        );

        await interaction.showModal(modal);
        return true;
    }

    if (interaction.customId === 'criar_keys') {
        const { createKeysPanel } = require('../Functions/keysManager');
        const { container, voltarButton } = createKeysPanel(interaction);

        await interaction.update({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'expirar_keys') {
        const { expirarKeys } = require('../Functions/keysManager');
        const quantidade = expirarKeys();
        const { createKeysPanel } = require('../Functions/keysManager');
        const { container, voltarButton } = createKeysPanel(interaction);

        await interaction.update({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });

        await interaction.followUp({
            content: `**${quantidade} Keys expiradas com sucesso!**\n-# Todas as Keys não resgatadas foram removidas.`,
            ephemeral: true
        });
        return true;
    }

    if (interaction.customId === 'voltar_painel_principal') {
        const { createMainPanel } = require('../commands/painel');
        const { loadTokens } = require('../Functions/tokenManager');
        const tokens = loadTokens();
        const userId = interaction.user.id;
        const hasToken = !!tokens[userId];

        const { loadPlanos } = require('../Functions/keysManager');
        const planosData = loadPlanos();
        const planoAtivo = planosData.planos.find(p => p.userId === userId && p.expiraEm > Date.now());

        const container = createMainPanel(interaction, hasToken, planoAtivo);

        await interaction.update({
            components: [container.toJSON()],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'voltar_config_principal') {
        const { createConfigPanel } = require('../commands/config');
        const { container, linkButton } = createConfigPanel(interaction);

        await interaction.update({
            components: [container.toJSON(), linkButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'remover_oauth2') {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
        const { tokenIsValid } = require('../Functions/tokenManager');

        if (!tokenIsValid(interaction.user.id)) {
            await interaction.reply({ content: 'Token inválido!', ephemeral: true });
            return true;
        }

        await interaction.deferReply({ ephemeral: true });

        const { startOAuthRemover } = require('../Functions/oauthRemover');
        const logs = await startOAuthRemover(interaction.user.id);

        if (logs.error) {
            await interaction.editReply(logs.error);
            return true;
        }

        if (logs.noBotsFound) {
            await interaction.editReply('Eita, parece que você e sortudo e não tem bots que tem permissão na sua conta ou está conectado nela.');
            return true;
        }

        const { MessageButton, MessageActionRow } = require('discord.js');
        const stopButton = new MessageButton()
            .setCustomId(`stop_execution_oauth_remover`)
            .setLabel('Parar')
            .setStyle('DANGER');

        await interaction.editReply({
            content: `Processo de remover Auth iniciado\n\n-# Auths Detectados: ${logs.detectedAuths}\n-# Bots desatourizados: ${logs.lastRevokedBot}`,
            components: [new MessageActionRow().addComponents(stopButton)],
            ephemeral: true
        });
        return true;
    }


    if (interaction.customId === 'stop_execution_channel_flooder') {
        const { stopChannelFlooder } = require('../Functions/channelFlooder');
        const stopped = stopChannelFlooder(interaction.user.id);

        if (stopped) {
            await interaction.update({
                content: 'Execução parada!',
                components: []
            });
        } else {
            await interaction.reply({
                content: 'Nenhuma execução ativa encontrada.',
                ephemeral: true
            });
        }
        return;
    }

    if (interaction.customId === 'stop_execution_oauth_remover') {
        const { stopOAuthRemover } = require('../Functions/oauthRemover');
        const stopped = stopOAuthRemover(interaction.user.id);

        if (stopped) {
            await interaction.update({
                content: 'Execução parada!',
                components: []
            });
        } else {
            await interaction.reply({
                content: 'Nenhuma execução ativa encontrada.',
                ephemeral: true
            });
        }
        return;
    }

    if (interaction.customId === 'rpc_configurar') {
        const { handleRichPresenceConfigurarButton } = require('../Functions/richPresenceHandler');
        return await handleRichPresenceConfigurarButton(interaction);
    }

    if (interaction.customId === 'rpc_limpar') {
        const { handleRichPresenceLimparButton } = require('../Functions/richPresenceHandler');
        return await handleRichPresenceLimparButton(interaction);
    }

    if (interaction.customId === 'rpc_parar') {
        const { handleRichPresencePararButton } = require('../Functions/richPresenceHandler');
        return await handleRichPresencePararButton(interaction);
    }

    if (interaction.customId === 'rpc_ligar') {
        const { handleRichPresenceLigarButton } = require('../Functions/richPresenceHandler');
        return await handleRichPresenceLigarButton(interaction);
    }

    if (interaction.customId === 'rpc_reiniciar') {
        const { handleRichPresenceReiniciarButton } = require('../Functions/richPresenceHandler');
        return await handleRichPresenceReiniciarButton(interaction);
    }

    if (interaction.customId === 'autobump_configurar') {
        const { handleAutoBumpConfigurarButton } = require('../Functions/autoBumpHandler');
        return await handleAutoBumpConfigurarButton(interaction);
    }

    if (interaction.customId === 'autobump_resetar') {
        const { handleAutoBumpResetarButton } = require('../Functions/autoBumpHandler');
        return await handleAutoBumpResetarButton(interaction);
    }

    if (interaction.customId === 'autobump_ativar') {
        const { handleAutoBumpAtivarButton } = require('../Functions/autoBumpHandler');
        return await handleAutoBumpAtivarButton(interaction);
    }

    if (interaction.customId === 'autobump_desativar') {
        const { handleAutoBumpDesativarButton } = require('../Functions/autoBumpHandler');
        return await handleAutoBumpDesativarButton(interaction);
    }

    if (interaction.customId === 'rpc_config_botoes') {
        const { handleRpcConfigBotoesButton } = require('../Functions/richPresenceHandler');
        return await handleRpcConfigBotoesButton(interaction);
    }

    if (interaction.customId === 'rpc_criar_botao') {
        const { handleRpcCriarBotaoButton } = require('../Functions/richPresenceHandler');
        return await handleRpcCriarBotaoButton(interaction);
    }

    if (interaction.customId === 'rpc_remover_botao') {
        const { handleRpcRemoverBotaoButton } = require('../Functions/richPresenceHandler');
        return await handleRpcRemoverBotaoButton(interaction);
    }

    if (interaction.customId === 'rpc_resetar_botoes') {
        const { handleRpcResetarBotoesButton } = require('../Functions/richPresenceHandler');
        return await handleRpcResetarBotoesButton(interaction);
    }

    if (interaction.customId === 'voltar_rpc') {
        const { handleVoltarRpcButton } = require('../Functions/richPresenceHandler');
        return await handleVoltarRpcButton(interaction);
    }

    if (interaction.customId === 'voice_farmer_configurar') {
        return await handleVoiceFarmerConfigurar(interaction);
    }

    if (interaction.customId === 'voice_farmer_iniciar') {
        return await handleVoiceFarmerIniciar(interaction);
    }

    if (interaction.customId === 'voice_farmer_parar') {
        return await handleVoiceFarmerParar(interaction);
    }

    if (interaction.customId === 'voice_farmer_audio') {
        return await handleVoiceFarmerAudio(interaction);
    }

    if (interaction.customId === 'status_rotator_configurar') {
        return await handleStatusRotatorConfigurar(interaction);
    }

    if (interaction.customId === 'status_rotator_iniciar') {
        return await handleStatusRotatorIniciar(interaction);
    }

    if (interaction.customId === 'status_rotator_parar') {
        return await handleStatusRotatorParar(interaction);
    }

    if (interaction.customId === 'status_rotator_preview') {
        return await handleStatusRotatorPreview(interaction);
    }

    if (interaction.customId === 'status_rotator_limpar') {
        return await handleStatusRotatorLimpar(interaction);
    }

    if (interaction.customId === 'voltar_funcoes') {
        const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
        const { Emojis } = require('../DataBaseJson');
        
        const container = new ContainerBuilder();

        container.setAccentColor(0x8a2be2).addSectionComponents(
            new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder({
                        content: `# Painel de Funções\n> seja bem vindo **${interaction.user.username}** ao painel de multifunções do Suf Tools!\n\n-# Esse bot está em fase beta, caso encontre algum erro, reporte.`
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
                    .setEmoji(`${Emojis.get(`clonar`)}`)
                    .setStyle(2)
            )
        );

        const voltarButton = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("voltar_painel_principal")
                .setEmoji(`${Emojis.get(`voltar`)}`)
                .setStyle(2)
        );

        await interaction.update({
            components: [container.toJSON(), voltarButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'config_gerenciar_rpc') {
        const { handleAdminRpcButton } = require('../Functions/adminRpcManager');
        return await handleAdminRpcButton(interaction);
    }

    if (interaction.customId.startsWith('admin_rpc_ligar_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_ligar_', '');
        const { handleAdminRpcAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcAction(interaction, 'ligar', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_parar_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_parar_', '');
        const { handleAdminRpcAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcAction(interaction, 'parar', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_reiniciar_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_reiniciar_', '');
        const { handleAdminRpcAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcAction(interaction, 'reiniciar', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_config_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_config_', '');
        const { handleAdminRpcAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcAction(interaction, 'config', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_botoes_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_botoes_', '');
        const { handleAdminRpcAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcAction(interaction, 'botoes', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_tempo_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_tempo_', '');
        const { handleAdminRpcAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcAction(interaction, 'tempo', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_adicionar_tempo_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_adicionar_tempo_', '');
        const { handleAdminRpcTempoAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcTempoAction(interaction, 'adicionar', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_remover_tempo_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_remover_tempo_', '');
        const { handleAdminRpcTempoAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcTempoAction(interaction, 'remover', targetUserId);
    }

    if (interaction.customId.startsWith('admin_rpc_setar_tempo_')) {
        const targetUserId = interaction.customId.replace('admin_rpc_setar_tempo_', '');
        const { handleAdminRpcTempoAction } = require('../Functions/adminRpcManager');
        return await handleAdminRpcTempoAction(interaction, 'setar', targetUserId);
    }

    if (interaction.customId.startsWith('voltar_admin_rpc_')) {
        const targetUserId = interaction.customId.replace('voltar_admin_rpc_', '');
        const { showAdminRpcPanel } = require('../Functions/adminRpcManager');
        await interaction.deferUpdate();
        await showAdminRpcPanel(interaction, targetUserId);
        return true;
    }

    if (interaction.customId === 'voltar_config_admin') {
        const { createConfigPanel } = require('../commands/config');
        const { container, linkButton } = createConfigPanel(interaction);
        await interaction.update({
            components: [container.toJSON(), linkButton],
            flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
        });
        return true;
    }

    if (interaction.customId === 'ai_server_confirmar') {
        const { handleAiServerConfirmar } = require('../Functions/aiServerCreator');
        return await handleAiServerConfirmar(interaction);
    }

    if (interaction.customId === 'ai_server_aperfeicoar') {
        const { handleAiServerAperfeicoar } = require('../Functions/aiServerCreator');
        return await handleAiServerAperfeicoar(interaction);
    }

    if (interaction.customId === 'ai_server_cancelar') {
        const { handleAiServerCancelar } = require('../Functions/aiServerCreator');
        return await handleAiServerCancelar(interaction);
    }

    if (interaction.customId === 'ai_server_criar_conta') {
        const { handleAiServerCriarConta } = require('../Functions/aiServerCreator');
        return await handleAiServerCriarConta(interaction);
    }

    return false;
}

module.exports = { handlePainelButtons };