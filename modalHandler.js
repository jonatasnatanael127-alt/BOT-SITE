const { handlePainelTokenModal } = require('../Functions/tokenManager');
const { handleClonarServidorModal } = require('../Functions/serverCloner');
const { handleLimparDmsModal } = require('../Functions/dmCleaner');
const { handleClonarSiteModal } = require('../Functions/siteCloner');
const { handleSairServidoresModal } = require('../Functions/serverLeaver');
const { handleLimparMensagensServidoresModal } = require('../Functions/serverCleaner');
const { handleFarmCallModal } = require('../Functions/voiceFarmer');
const { handleFlodarCanaisModal } = require('../Functions/channelFlooder');
const { handleExtrairMensagensModal } = require('../Functions/messageExtractor');
const { handleAlternarStatusModal } = require('../Functions/statusRotator');
const { handleBackupMensagensModal } = require('../Functions/messageBackup');
const { handleLogsConfigModal } = require('../Eventos/logsConfig');
const { handleDivulgacaoConfigModal, handleDivulgacaoContentModal, handleDivulgacaoEmbedModal, handleDivulgacaoBotoesModal } = require('../Functions/divulgationSystem');

async function handlePainelModals(interaction) {
    if (interaction.customId === 'modal_painel_token') {
        return await handlePainelTokenModal(interaction);
    }

    if (interaction.customId === 'modal_limpar_dms') {
        const { loadTokens } = require('../Functions/tokenManager');
        const tokens = loadTokens();
        const token = tokens[interaction.user.id];
        return await handleLimparDmsModal(interaction, token);
    }

    if (interaction.customId === 'modal_clonar_servidor') {
        return await handleClonarServidorModal(interaction);
    }

    if (interaction.customId === 'modal_clonar_site') {
        return await handleClonarSiteModal(interaction);
    }

    if (interaction.customId === 'modal_sair_servidores') {
        return await handleSairServidoresModal(interaction);
    }

    if (interaction.customId === 'modal_limpar_mensagens_servidores') {
        return await handleLimparMensagensServidoresModal(interaction);
    }

    if (interaction.customId === 'modal_farm_call') {
        return await handleFarmCallModal(interaction);
    }

    if (interaction.customId === 'modal_flodar_canais') {
        return await handleFlodarCanaisModal(interaction);
    }

    if (interaction.customId === 'modal_extrair_mensagens') {
        return await handleExtrairMensagensModal(interaction);
    }

    if (interaction.customId === 'modal_alternar_status') {
        return await handleAlternarStatusModal(interaction);
    }

    if (interaction.customId === 'modal_backup_mensagens') {
        return await handleBackupMensagensModal(interaction);
    }

    if (interaction.customId === 'modal_divulgacao_configurar') {
        return await handleDivulgacaoConfigModal(interaction);
    }

    if (interaction.customId === 'modal_divulgacao_content') {
        return await handleDivulgacaoContentModal(interaction);
    }

    if (interaction.customId === 'modal_divulgacao_embed') {
        return await handleDivulgacaoEmbedModal(interaction);
    }

    if (interaction.customId === 'modal_divulgacao_botoes') {
        return await handleDivulgacaoBotoesModal(interaction);
    }



    if (interaction.customId === 'modal_criar_keys') {
        const { createKeys } = require('../Functions/keysManager');
        const { createKeysPanel } = require('../Functions/keysManager');
        const { MessageFlags } = require('discord.js');

        const quantidade = parseInt(interaction.fields.getTextInputValue('quantidade_keys'));
        const duracao = interaction.fields.getTextInputValue('duracao_plano');
        
        const selectedRoles = interaction.fields.fields.get('cargo_select')?.roles;
        const cargoId = selectedRoles ? Array.from(selectedRoles.keys())[0] : null;

        if (!cargoId) {
            await interaction.reply({
                content: 'Nenhum cargo foi selecionado!',
                ephemeral: true
            });
            return true;
        }

        if (isNaN(quantidade) || quantidade < 1) {
            await interaction.reply({
                content: 'Quantidade inválida! Digite um número válido.',
                ephemeral: true
            });
            return true;
        }

        const keys = createKeys(quantidade, cargoId, duracao);

        const keysText = keys.join('\n');
        const buffer = Buffer.from(keysText, 'utf-8');

        const { AttachmentBuilder } = require('discord.js');
        const attachment = new AttachmentBuilder(buffer, { name: 'keys.txt' });

        await interaction.reply({
            content: `**${quantidade} Keys criadas com sucesso!**\n-# Cargo: <@&${cargoId}>\n-# Duração: ${duracao}`,
            files: [attachment],
            ephemeral: true
        });

        return true;
    }

    if (interaction.customId === 'modal_resgatar_key') {
        const { resgatarKey } = require('../Functions/keysManager');
        const { loadTokens } = require('../Functions/tokenManager');
        const { MessageFlags } = require('discord.js');
        const userId = interaction.user.id;
        const keyString = interaction.fields.getTextInputValue('key_input').trim();

        const result = await resgatarKey(keyString, userId, interaction.client);

        await interaction.reply({
            content: result.success ? `${result.message}\n-# Duração: **${result.duracao}**` : result.message,
            ephemeral: true
        });

        if (result.success) {
            try {
                const tokens = loadTokens();
                const hasToken = !!tokens[userId];
                const { loadPlanos } = require('../Functions/keysManager');
                const planosData = loadPlanos();
                const planoAtivo = planosData.planos.find(p => p.userId === userId && p.expiraEm > Date.now());
                const { createMainPanel } = require('../commands/painel');
                const container = createMainPanel(interaction, hasToken, planoAtivo);

                const originalMessage = await interaction.message;
                if (originalMessage) {
                    await originalMessage.edit({
                        components: [container.toJSON()],
                        flags: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2]
                    });
                }
            } catch (e) {}
        }

        return true;
    }

    if (interaction.customId.startsWith('modal_log_config_')) {
        const { handleLogsConfigModal } = require('../Functions/logsConfigManager');
        return await handleLogsConfigModal(interaction);
    }

    if (interaction.customId === 'modal_logs_config') {
        return await handleLogsConfigModal(interaction);
    }

    if (interaction.customId === 'modal_rpc_config') {
        const { handleRichPresenceConfigModal } = require('../Functions/richPresenceHandler');
        return await handleRichPresenceConfigModal(interaction);
    }

    if (interaction.customId === 'modal_rpc_criar_botao') {
        const { handleRpcCriarBotaoModal } = require('../Functions/richPresenceHandler');
        return await handleRpcCriarBotaoModal(interaction);
    }

    if (interaction.customId.startsWith('modal_rpc_editar_botao_')) {
        const { handleRpcEditarBotaoModal } = require('../Functions/richPresenceHandler');
        const buttonIndex = parseInt(interaction.customId.replace('modal_rpc_editar_botao_', ''));
        return await handleRpcEditarBotaoModal(interaction, buttonIndex);
    }

    if (interaction.customId === 'modal_rpc_remover_botao') {
        const { handleRpcRemoverBotaoModal } = require('../Functions/richPresenceHandler');
        return await handleRpcRemoverBotaoModal(interaction);
    }

    if (interaction.customId === 'modal_autobump_config') {
        const { handleAutoBumpConfigModal } = require('../Functions/autoBumpHandler');
        return await handleAutoBumpConfigModal(interaction);
    }

    if (interaction.customId === 'modal_blacklist_adicionar') {
        const { handleBlacklistAdicionarModal } = require('../Functions/blacklistHandler');
        return await handleBlacklistAdicionarModal(interaction);
    }

    if (interaction.customId === 'modal_blacklist_remover') {
        const { handleBlacklistRemoverModal } = require('../Functions/blacklistHandler');
        return await handleBlacklistRemoverModal(interaction);
    }

    if (interaction.customId === 'modal_admin_rpc_select') {
        const { handleAdminRpcSelectModal } = require('../Functions/adminRpcManager');
        return await handleAdminRpcSelectModal(interaction);
    }

    if (interaction.customId.startsWith('modal_admin_rpc_config_')) {
        const targetUserId = interaction.customId.replace('modal_admin_rpc_config_', '');
        const { handleAdminRpcConfigModal } = require('../Functions/adminRpcManager');
        return await handleAdminRpcConfigModal(interaction, targetUserId);
    }

    if (interaction.customId.startsWith('modal_admin_rpc_tempo_')) {
        const parts = interaction.customId.replace('modal_admin_rpc_tempo_', '').split('_');
        const action = parts[0];
        const targetUserId = parts[1];
        const { handleAdminRpcTempoModal } = require('../Functions/adminRpcManager');
        return await handleAdminRpcTempoModal(interaction, action, targetUserId);
    }

    if (interaction.customId === 'modal_ai_server_creator') {
        const { handleAiServerCreatorModal } = require('../Functions/aiServerCreator');
        return await handleAiServerCreatorModal(interaction);
    }

    if (interaction.customId === 'modal_ai_server_aperfeicoar') {
        const { handleAiServerAperfeicoarModal } = require('../Functions/aiServerCreator');
        return await handleAiServerAperfeicoarModal(interaction);
    }

    return false;
}

module.exports = { handlePainelModals };