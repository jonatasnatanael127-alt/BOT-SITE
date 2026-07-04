const { validateToken } = require('./tokenManager');

const activeOAuthRemovers = new Map();

async function removerOAuth2(interaction, token) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));
    const baseUrl = 'https://discord.com/api/v10';
    const userId = interaction.user.id;

    const tokenIsValid = await validateToken(token, true, userId);
    if (!tokenIsValid) {
        await interaction.editReply({ content: "Ops! Parece que seu token está inválido.\n-# Volte ao painel do suf Tools, e coloque um novo token." });
        return;
    }

    const abortController = new AbortController();
    activeOAuthRemovers.set(userId, abortController);

    const headers = {
        'Authorization': token
    };

    async function waitForRateLimit(retryAfter = 1000) {
        await new Promise(resolve => setTimeout(resolve, retryAfter));
    }

    async function revokeAuthWithRetry(authId, maxRetries = 3) {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const deleteResponse = await fetch(`${baseUrl}/oauth2/tokens/${authId}`, {
                    method: 'DELETE',
                    headers,
                    signal: abortController.signal
                });

                if (deleteResponse.ok || deleteResponse.status === 204) {
                    return true;
                }

                if (deleteResponse.status === 429) {
                    const retryData = await deleteResponse.json().catch(() => ({}));
                    await waitForRateLimit((retryData.retry_after || 1) * 1000);
                    continue;
                }

                return false;
            } catch (error) {
                if (error.name === 'AbortError') {
                    throw error;
                }
                if (attempt === maxRetries - 1) return false;
                await waitForRateLimit(500);
            }
        }
        return false;
    }

    try {
        const authResponse = await fetch(`${baseUrl}/oauth2/tokens`, {
            headers,
            signal: abortController.signal
        });

        if (!authResponse.ok) {
            if (authResponse.status === 429) {
                const rateLimitData = await authResponse.json().catch(() => ({}));
                const retryAfter = (rateLimitData.retry_after || 1) * 1000;
                await waitForRateLimit(retryAfter);
                return removerOAuth2(interaction, token);
            }
            if (authResponse.status === 401 || authResponse.status === 403) {
                throw new Error('Token inválido ou sem permissão.');
            }
            throw new Error(`Erro ao buscar autorizações (${authResponse.status}).`);
        }

        const authorizations = await authResponse.json();

        if (authorizations.length === 0) {
            activeOAuthRemovers.delete(userId);
            await interaction.editReply({ 
                content: 'Eita, parece que você e sortudo e não tem bots que tem permissão na sua conta ou está conectado nela.',
                components: []
            });
            return;
        }

        await interaction.editReply({ 
            content: `Processo de remover Auth iniciado\n\n-# Auths Detectados: \`\`${authorizations.length}\`\`\n-# Bots desautorizados: \`\`Iniciando...\`\``,
            components: [
                {
                    type: 1,
                    components: [
                        {
                            type: 2,
                            label: 'Parar execução',
                            style: 4,
                            custom_id: `stop_execution_oauth_remover`
                        }
                    ]
                }
            ]
        });

        let totalRemovidos = 0;

        for (let i = 0; i < authorizations.length; i++) {
            if (abortController.signal.aborted) {
                activeOAuthRemovers.delete(userId);
                await interaction.editReply({ content: 'Execução parada!', components: [] });
                return;
            }

            const auth = authorizations[i];
            const appName = auth.application?.name || 'Aplicação Desconhecida';

            const success = await revokeAuthWithRetry(auth.id);

            if (success) {
                totalRemovidos++;
                await interaction.editReply({ 
                    content: `Processo de remover Auth iniciado\n\n-# Auths Detectados: \`\`${authorizations.length}\`\`\n-# Bots desautorizados: \`\`${appName}\`\``,
                    components: [
                        {
                            type: 1,
                            components: [
                                {
                                    type: 2,
                                    label: 'Parar Execução',
                                    style: 4,
                                    custom_id: `stop_execution_oauth_remover`
                                }
                            ]
                        }
                    ]
                });
            }

            await waitForRateLimit(800);
        }

        activeOAuthRemovers.delete(userId);
        await interaction.editReply({ 
            content: `Processo de remover verificações de bot concluído!\n-# Total de bots desautorizados: \`\`${totalRemovidos}\`\``,
            components: []
        });

        const { sendLogEmbed } = require('../Eventos/logsManager');
        if (interaction.guildId) {
            await sendLogEmbed(
                interaction.client,
                userId,
                interaction.guildId,
                'Remover Auth',
                `Finalizado com sucesso! Total removido: ${totalRemovidos}`
            );
        }

    } catch (error) {
        activeOAuthRemovers.delete(userId);
        if (error.name === 'AbortError') {
            await interaction.editReply({ content: 'Execução parada!', components: [] });
            return;
        }
        throw error;
    }
}

function stopOAuthRemover(userId) {
    const controller = activeOAuthRemovers.get(userId);
    if (controller) {
        controller.abort();
        return true;
    }
    return false;
}

async function handleRemoverOAuth2Select(interaction, token) {
    await interaction.deferReply({ ephemeral: true });
    try {
        await removerOAuth2(interaction, token);
    } catch (error) {
        await interaction.editReply({
            content: `Erro ao remover OAuth2: ${error.message}`
        });
    }
    return true;
}

module.exports = { removerOAuth2, handleRemoverOAuth2Select, stopOAuthRemover };

