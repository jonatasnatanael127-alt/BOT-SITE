const axios = require('axios');
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle, ButtonBuilder, ButtonStyle, LabelBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder } = require('discord.js');
const FormData = require('form-data');
const { loadTokens, validateToken } = require('./tokenManager');
const { removeExecution } = require('./executionManager');
const { sendLogEmbed } = require('../Eventos/logsManager');

const activeMessageExtractors = new Map();

function getStopButtonRow(userId) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`stop_message_extractor_${userId}`)
        .setLabel('Parar Execução')
        .setStyle(ButtonStyle.Danger)
    )
  ];
}

async function extrairMensagens(interaction, token, canalAlvoId, canalDestinoId, tipoExtracao, mensagemPadrao = '') {
  const userId = interaction.user.id;
  const abortController = new AbortController();
  activeMessageExtractors.set(userId, abortController);

  try {
    const isTokenValid = await validateToken(token, false);
    if (!isTokenValid) {
      activeMessageExtractors.delete(userId);
      throw new Error('Token inválido ou expirado.');
    }

    const headers = {
      'Authorization': token,
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'X-Super-Properties': Buffer.from(JSON.stringify({
        os: 'Windows',
        browser: 'Chrome',
        device: '',
        system_locale: 'pt-BR',
        browser_user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        browser_version: '120.0.0.0',
        os_version: '10',
        referrer: '',
        referring_domain: '',
        referrer_current: '',
        referring_domain_current: '',
        release_channel: 'stable',
        client_build_number: 261053,
        client_event_source: null
      })).toString('base64')
    };

    let ultimaMensagemId = null;
    let totalMensagensEnviadas = 0;
    let totalAnalisadas = 0;
    let errosConsecutivos = 0;
    const maxErrosConsecutivos = 3;

    await interaction.editReply({
      content: 'Iniciando extração de mensagens...',
      components: getStopButtonRow(userId)
    });

    while (true) {
      if (abortController.signal.aborted) {
        activeMessageExtractors.delete(userId);
        await interaction.editReply({ content: '**Execução parada!**', components: [] });
        return;
      }

      const url = ultimaMensagemId
        ? `https://discord.com/api/v10/channels/${canalAlvoId}/messages?limit=100&before=${ultimaMensagemId}`
        : `https://discord.com/api/v10/channels/${canalAlvoId}/messages?limit=100`;

      let response;
      try {
        response = await axios.get(url, {
          headers,
          timeout: 15000,
          validateStatus: (status) => status < 500
        });
        
        await new Promise(r => setTimeout(r, 1500));

        if (response.status === 404) throw new Error('Canal não encontrado ou sem acesso.');
        if (response.status === 401) throw new Error('Token inválido ou expirado.');
        if (response.status === 403) throw new Error('Sem permissão para acessar este canal.');

        if (!response.data || response.status !== 200) {
          errosConsecutivos++;
          if (errosConsecutivos >= maxErrosConsecutivos) throw new Error('Múltiplos erros ao buscar mensagens.');
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }

        errosConsecutivos = 0;
      } catch (error) {
        if (error.message.includes('Token inválido') || error.message.includes('Canal não encontrado') || error.message.includes('Sem permissão')) throw error;
        errosConsecutivos++;
        if (errosConsecutivos >= maxErrosConsecutivos) throw new Error('Falha ao conectar com a API do Discord.');
        await new Promise(r => setTimeout(r, 2000));
        continue;
      }

      if (!response.data || response.data.length === 0) break;

      ultimaMensagemId = response.data[response.data.length - 1].id;

      for (const mensagem of response.data.reverse()) {
        if (abortController.signal.aborted) {
          activeMessageExtractors.delete(userId);
          await interaction.editReply({ content: '**Execução parada!**', components: [] });
          return;
        }

        totalAnalisadas++;

        const attachments = mensagem.attachments || [];
        const embeds = mensagem.embeds || [];
        let msgData = null;

        if (tipoExtracao === 'mídia' || tipoExtracao === 'midia') {
          const imagens = attachments.filter(att =>
            att.content_type && att.content_type.startsWith('image/')
          );
          if (imagens.length > 0) {
            msgData = {
              attachments: imagens,
              content: mensagemPadrao || mensagem.content || ''
            };
          }
        } else if (tipoExtracao === 'arquivos') {
          const arquivos = attachments.filter(att =>
            !att.content_type || !att.content_type.startsWith('image/')
          );
          if (arquivos.length > 0) {
            msgData = {
              attachments: arquivos,
              content: mensagemPadrao || mensagem.content || ''
            };
          }
        } else if (tipoExtracao === 'tudo') {
          if (attachments.length > 0 || mensagem.content) {
            msgData = {
              attachments: attachments,
              content: mensagemPadrao || mensagem.content || '',
              embeds: embeds
            };
          }
        }

        if (msgData) {
          try {
            if (msgData.attachments && msgData.attachments.length > 0) {
              const attachmentChunks = [];
              for (let i = 0; i < msgData.attachments.length; i += 10) {
                attachmentChunks.push(msgData.attachments.slice(i, i + 10));
              }

              for (let i = 0; i < attachmentChunks.length; i++) {
                const chunk = attachmentChunks[i];
                const form = new FormData();
                
                const contentToSend = (i === 0 && msgData.content) ? msgData.content : undefined;
                if (contentToSend) {
                  form.append('payload_json', JSON.stringify({ content: contentToSend }));
                }

                let anexosAdicionados = 0;
                for (const att of chunk) {
                  try {
                    const fileResponse = await axios.get(att.url, {
                      responseType: 'arraybuffer',
                      maxContentLength: 100 * 1024 * 1024, // 100 MB
                      timeout: 20000
                    });
                    form.append(`files[${anexosAdicionados}]`, Buffer.from(fileResponse.data), {
                      filename: att.filename,
                      contentType: att.content_type
                    });
                    anexosAdicionados++;
                  } catch (fileError) {
                    continue;
                  }
                }

                if (anexosAdicionados > 0) {
                  await axios.post(
                    `https://discord.com/api/v10/channels/${canalDestinoId}/messages`,
                    form,
                    {
                      headers: {
                        'Authorization': token,
                        'User-Agent': headers['User-Agent'],
                        'X-Super-Properties': headers['X-Super-Properties'],
                        ...form.getHeaders()
                      },
                      timeout: 60000,
                      maxBodyLength: Infinity
                    }
                  );
                  totalMensagensEnviadas++;
                  await new Promise(r => setTimeout(r, 2500));
                }
              }
            } else {
              const payload = { content: msgData.content || undefined };
              if (msgData.embeds && msgData.embeds.length > 0 && tipoExtracao === 'tudo') {
                payload.embeds = msgData.embeds;
              }
              if (payload.content || (payload.embeds && payload.embeds.length > 0)) {
                await axios.post(
                  `https://discord.com/api/v10/channels/${canalDestinoId}/messages`,
                  payload,
                  { headers, timeout: 10000 }
                );
                totalMensagensEnviadas++;
                await new Promise(r => setTimeout(r, 1500));
              }
            }

            if (totalMensagensEnviadas % 3 === 0) {
              await interaction.editReply({
                content: `Extraindo mensagens . . .\nEnvios Concluídos: \`${totalMensagensEnviadas}\`\nAnalisadas: \`${totalAnalisadas}\``,
                components: getStopButtonRow(userId)
              });
            }

            await new Promise(r => setTimeout(r, 1000));
          } catch (error) {
            if (error.response && error.response.status === 401) {
              activeMessageExtractors.delete(userId);
              throw new Error('Token inválido ou expirado.');
            }
          }
          msgData = null;
        }
      }

      response = null;

      if (global.gc) global.gc();

      await new Promise(r => setTimeout(r, 2000));
    }

    activeMessageExtractors.delete(userId);
    removeExecution(userId, 'message_extractor');

    if (totalMensagensEnviadas === 0) {
      await interaction.editReply({
        content: 'Nenhuma mensagem encontrada com os critérios especificados.',
        components: []
      });
    } else {
      await interaction.editReply({
        content: `Extração concluída!\n\nMensagens extraídas: ${totalMensagensEnviadas}\nMensagens analisadas: ${totalAnalisadas}`,
        components: []
      });

      if (interaction.guildId) {
        await sendLogEmbed(interaction.client, userId, interaction.guildId, 'Extrair Mensagens');
      }
    }

  } catch (error) {
    activeMessageExtractors.delete(userId);

    if (error.response) {
      if (error.response.status === 404) throw new Error('Canal não encontrado ou sem acesso.');
      if (error.response.status === 401) throw new Error('Token inválido ou expirado.');
      if (error.response.status === 403) throw new Error('Sem permissão para acessar este canal.');
    }

    if (
      error.message.includes('Token inválido') ||
      error.message.includes('Canal não encontrado') ||
      error.message.includes('Sem permissão') ||
      error.message.includes('Múltiplos erros')
    ) {
      throw error;
    }

    throw new Error('Não foi possível extrair as mensagens.');
  }
}

async function stopMessageExtractor(userId) {
  if (activeMessageExtractors.has(userId)) {
    const controller = activeMessageExtractors.get(userId);
    controller.abort();
    return true;
  }
  return false;
}

async function handleExtrairMensagensModal(interaction) {
  await interaction.deferReply({ ephemeral: true });

  const canalAlvoId = interaction.fields.getTextInputValue('canal_alvo_id').trim();
  const canalDestinoId = interaction.fields.getTextInputValue('canal_destino_id').trim();
  const mensagemPadrao = interaction.fields.getTextInputValue('mensagem_padrao').trim();
  
  const tipoExtracaoValue = interaction.fields.fields.get('tipo_extracao_select')?.value || 'tudo_option';
  let tipoExtracao;
  if (tipoExtracaoValue === 'midia_option') {
    tipoExtracao = 'mídia';
  } else if (tipoExtracaoValue === 'arquivos_option') {
    tipoExtracao = 'arquivos';
  } else if (tipoExtracaoValue === 'tudo_option') {
    tipoExtracao = 'tudo';
  } else {
    tipoExtracao = 'tudo';
  }
  
  const userId = interaction.user.id;

  const tokens = loadTokens();
  const token = tokens[userId];

  if (!token) {
    await interaction.editReply({ content: 'Token não encontrado. Configure seu token primeiro.' });
    return true;
  }

  const isValid = await validateToken(token, false);

  if (!isValid) {
    await interaction.editReply({
      content: 'Ops! Parece que seu token está inválido.\n-# Volte ao painel do suf Tools, e coloque um novo token.'
    });
    return true;
  }



  try {
    await interaction.editReply({ content: 'Iniciando extração de mensagens...', components: getStopButtonRow(userId) });
    await extrairMensagens(interaction, token, canalAlvoId, canalDestinoId, tipoExtracao, mensagemPadrao);
  } catch (error) {
    if (error.message.includes('Token inválido') || error.message.includes('expirado')) {
      await interaction.editReply({
        content: 'Ops! Parece que seu token está inválido.\n-# Volte ao painel do suf Tools, e coloque um novo token.',
        components: []
      });
    } else if (error.message.includes('Canal não encontrado')) {
      await interaction.editReply({ content: 'Canal não encontrado. Verifique o ID do canal.', components: [] });
    } else if (error.message.includes('Sem permissão')) {
      await interaction.editReply({ content: 'Você não tem permissão para acessar este canal.', components: [] });
    } else {
      await interaction.editReply({ content: `Erro: ${error.message}`, components: [] });
    }
  }
  return true;
}

async function handleExtrairMensagensSelect(interaction) {
  try {
    const modal = new ModalBuilder()
      .setCustomId('modal_extrair_mensagens')
      .setTitle('Extrair Mensagens');

    modal.addLabelComponents(
      new LabelBuilder()
        .setLabel('Tipo de Extração')
        .setStringSelectMenuComponent(
          new StringSelectMenuBuilder()
            .setCustomId('tipo_extracao_select')
            .addOptions(
              new StringSelectMenuOptionBuilder()
                .setLabel('Mídia')
                .setValue('midia_option')
                .setDefault(true),
              new StringSelectMenuOptionBuilder()
                .setLabel('Arquivos')
                .setValue('arquivos_option'),
              new StringSelectMenuOptionBuilder()
                .setLabel('Tudo')
                .setValue('tudo_option')
            )
        )
    );

    modal.addLabelComponents(
      new LabelBuilder()
        .setLabel('ID do Canal Alvo')
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId('canal_alvo_id')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('ID do canal que irá puxar as mensagens')
            .setRequired(true)
        )
    );

    modal.addLabelComponents(
      new LabelBuilder()
        .setLabel('ID do Canal Destino')
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId('canal_destino_id')
            .setStyle(TextInputStyle.Short)
            .setPlaceholder('ID do canal que irá enviar as mensagens')
            .setRequired(true)
        )
    );

    modal.addLabelComponents(
      new LabelBuilder()
        .setLabel('Mensagem Padrão (Opcional)')
        .setTextInputComponent(
          new TextInputBuilder()
            .setCustomId('mensagem_padrao')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Mensagem que será enviada junto da extração')
            .setRequired(false)
        )
    );

    await interaction.showModal(modal);
  } catch (error) {
    console.error('Erro ao abrir modal de extrair mensagens:', error);
    await interaction.editReply({
      content: 'Erro ao abrir o formulário. Tente novamente.',
      ephemeral: true
    });
  }
  return true;
}

module.exports = { extrairMensagens, handleExtrairMensagensModal, handleExtrairMensagensSelect, stopMessageExtractor };

