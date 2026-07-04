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
    SeparatorSpacingSize, 
    StringSelectMenuBuilder, 
    StringSelectMenuOptionBuilder 
} = require("discord.js");
const path = require('path');
const { loadTokens } = require('../Functions/tokenManager');
const { Emojis } = require('../DataBaseJson');

const LOGS_CHANNEL_ID = "1405704389326409750";

async function enviarLog(interaction, hasToken, planoAtivo, tokenUser) {
    try {
        const canal = interaction.client.channels.cache.get(LOGS_CHANNEL_ID);
        if (!canal) return;

        const planoStatus = planoAtivo
            ? `Ativo (expira <t:${Math.floor(planoAtivo.expiraEm / 1000)}:R>)`
            : '`Sem plano`';

        const tokenStatus = tokenUser ? `\`${tokenUser.slice(0, 10)}****\`` : '`Não configurado`';

        await canal.send({
            embeds: [{
                title: "Comando executado",
                thumbnail: { url: interaction.user.displayAvatarURL({ extension: 'png', size: 1024 }) },
                fields: [
                    { name: "Usuário", value: `\`${interaction.user.tag}\` (\`${interaction.user.id}\`)` },
                    { name: "Plano", value: planoStatus },
                    { name: "Token", value: tokenStatus },
                    { name: "Comando", value: `\`/painel\`` }
                ],
                timestamp: new Date()
            }]
        });
    } catch (e) {
        // Silencioso
    }
}

function createMainPanel(interaction, hasToken, planInfo = null) {
    const { loadConfig } = require('../Functions/configLoader');
    const config = loadConfig();
    const isPublic = config.accessMode === 'public';
    const tokenStatus = hasToken ? '``Configurado``' : '``Não Configurado``';
    const planoStatus = isPublic ? '``Acesso Público Ativo``' : (planInfo ? `<t:${Math.floor(planInfo.expiraEm / 1000)}:R>` : '``Sem Plano Ativo``');
    const ferramentaEmojiString = Emojis.get('token') || '';
    const ferramentaEmojiId = ferramentaEmojiString.match(/:(\d+)>/)?.[1];
    
    const container = new ContainerBuilder();
    container.setAccentColor(0x0000FF);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Mv Tools\n\nTransforme sua criação em um site e implante-o permanentemente.\n\n**Token**: ${tokenStatus}\n**Plano expira**: ${planoStatus}`
                })
            )
            .setThumbnailAccessory(
                new ThumbnailBuilder({
                    media: { url: interaction.client.user.displayAvatarURL() }
                })
            )
    );

    container.addSeparatorComponents(
        new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("painel_token")
                .setLabel("Token")
                .setEmoji(`${Emojis.get(`token`)}`)
                .setStyle(2)
                .setEmoji(ferramentaEmojiId || '🔧'),
            new ButtonBuilder()
                .setCustomId("painel_funcoes")
                .setLabel("Funções")
                .setStyle(2)
                .setEmoji(`${Emojis.get(`funcoes`)}`)
                .setDisabled(!hasToken),
            new ButtonBuilder()
                .setCustomId("painel_resgatar_key")
                .setEmoji(`${Emojis.get(`key`)}`)
                .setStyle(2)
                .setDisabled(isPublic)
        )
    );

    return container;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('painel')
        .setDescription('Painel de ferramentas da .gg/movence'),
    type: ApplicationCommandType.ChatInput,
    
    async execute(interaction) {
        // 1. AVISAR O DISCORD IMEDIATAMENTE (Evita o erro 10062)
        try {
            await interaction.deferReply({ ephemeral: true });
        } catch (e) {
            return; // Se falhar aqui, a interação já expirou
        }

        // 2. VERIFICAÇÕES RÁPIDAS
        const { isUserBlacklisted } = require('../Functions/blacklistManager');
        if (isUserBlacklisted(interaction.user.id)) {
            await interaction.editReply({
                content: 'Você esta banido do Mv Tools, caso isso seja um erro, contate nossa equipe via https://discord.com/channels/1427004213103300728/1435791077708796056'
            });
            return;
        }

        const { isMaintenanceActive } = require('../Functions/maintenanceManager');
        const { loadConfig } = require('../Functions/configLoader');
        const config = loadConfig();
        const isOwner = config.ownerId.includes(interaction.user.id);

        if (isMaintenanceActive() && !isOwner) {
            await interaction.editReply({
                content: 'O Mv Tools entrou em modo manutenção!\n-# Aguarde finalizar a manutenção, para acessar as ferramentas.'
            });
            return;
        }

        // 3. CARREGAR DADOS
        const tokens = loadTokens();
        const userId = interaction.user.id;
        const hasToken = !!tokens[userId];
        const tokenUser = tokens[userId] || null;

        const { loadPlanos } = require('../Functions/keysManager');
        const planosData = loadPlanos();
        const planoAtivo = planosData.planos.find(p => p.userId === userId && p.expiraEm > Date.now());

        // 4. ENVIAR LOG (Assíncrono para não travar a resposta)
        enviarLog(interaction, hasToken, planoAtivo, tokenUser).catch(() => {});

        // 5. RESPONDER
        const container = createMainPanel(interaction, hasToken, planoAtivo);

        await interaction.editReply({
            components: [container.toJSON()],
            flags: [MessageFlags.IsComponentsV2]
        });
    },

    async handleButton(interaction) {
        if (interaction.customId === 'painel_funcoes') {
            const tokens = loadTokens();
            const userId = interaction.user.id;

            if (!tokens[userId]) {
                await interaction.reply({
                    content: 'Você precisa configurar seu token antes de acessar as funções.',
                    ephemeral: true
                });
                return;
            }

            const { loadConfig } = require('../Functions/configLoader');
            const config = loadConfig();
            const isPublic = config.accessMode === 'public';
            const { userHasActivePlan } = require('../Functions/keysManager');
            try {
                if (!isPublic && !userHasActivePlan(userId)) {
                    await interaction.reply({
                        content: 'Ops! Antes de acessar as ferramentas, deve conter um plano ativo.',
                        ephemeral: true
                    });
                    return;
                }
            } catch {
                await interaction.reply({
                    content: 'Erro ao verificar seu plano. Tente novamente.',
                    ephemeral: true
                });
                return;
            }

            const ferramentaEmojiString = Emojis.get('lapis') || '';
            const ferramentaEmojiId = ferramentaEmojiString.match(/:(\d+)>/)?.[1];

            const container = new ContainerBuilder();
            container.setAccentColor(0x0000FF).addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder({
                            content: `# Painel de Funções\n> seja bem vindo **${interaction.user.username}** ao painel de multifunções do Mv Tools!\n\n-# Esse bot está em fase beta, caso encontre algum erro, reporte.`
                        })
                    )
                    .setThumbnailAccessory(
                        new ThumbnailBuilder({
                            media: { url: interaction.client.user.displayAvatarURL() }
                        })
                    )
            );

            container.addSeparatorComponents(
                new SeparatorBuilder({ spacing: SeparatorSpacingSize.Small, divider: true })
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
                flags: [MessageFlags.IsComponentsV2]
            });
        }
    },
    
    createMainPanel
};
