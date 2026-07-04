
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { URL } = require('url');
const { ModalBuilder, ActionRowBuilder, TextInputBuilder, TextInputStyle } = require('discord.js');
const { loadTokens } = require('./tokenManager');
const { checkTokenValidity } = require('./validationHelper');

async function handleClonarSiteModal(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const urlSite = interaction.fields.getTextInputValue('url_site');
    const tokens = loadTokens();
    const userToken = tokens[interaction.user.id];
    
    if (!userToken) {
        await interaction.editReply({ content: 'Token não encontrado. Configure seu token primeiro.' });
        return true;
    }

    const tokenIsValid = await checkTokenValidity(interaction, userToken, interaction.user.id);
    if (!tokenIsValid) return true;

    try {
        await interaction.editReply({ content: '**Iniciando clonagem do site...**' });
        
        let normalizedUrl = urlSite.trim();
        if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
            normalizedUrl = 'https://' + normalizedUrl;
        }

        const zip = new AdmZip();
        const visitedUrls = new Set();
        const downloadedResources = new Map();

        const fetchResource = async (resourceUrl) => {
            try {
                const response = await axios.get(resourceUrl, {
                    responseType: 'arraybuffer',
                    timeout: 10000,
                    headers: { 'User-Agent': 'Mozilla/5.0' }
                });
                return { data: response.data, contentType: response.headers['content-type'] };
            } catch (error) {
                return null;
            }
        };

        const getLocalPath = (resourceUrl) => {
            const parsedUrl = new URL(resourceUrl);
            let path = parsedUrl.pathname;
            if (path === '/' || path === '') {
                return 'index.html';
            }
            if (!path.includes('.')) {
                path = path + '.html';
            }
            const cleanPath = path.startsWith('/') ? path.substring(1) : path;
            return 'assets/' + cleanPath;
        };

        const processHtml = async (htmlContent, pageUrl) => {
            const $ = cheerio.load(htmlContent);
            const parsedBaseUrl = new URL(pageUrl);
            const baseOrigin = parsedBaseUrl.origin;
            const resourcePromises = [];

            $('link[href], script[src], img[src]').each((i, element) => {
                const attr = $(element).attr('href') ? 'href' : 'src';
                let resourceUrl = $(element).attr(attr);
                
                if (resourceUrl && !resourceUrl.startsWith('data:')) {
                    try {
                        let fullUrl = resourceUrl;
                        if (resourceUrl.startsWith('//')) {
                            fullUrl = parsedBaseUrl.protocol + resourceUrl;
                        } else if (resourceUrl.startsWith('/')) {
                            fullUrl = baseOrigin + resourceUrl;
                        } else if (!resourceUrl.startsWith('http')) {
                            fullUrl = new URL(resourceUrl, pageUrl).href;
                        }
                        
                        const localPath = getLocalPath(fullUrl);
                        $(element).attr(attr, localPath);
                        resourcePromises.push(fetchAndStoreResource(fullUrl));
                    } catch (error) {}
                }
            });
            
            await Promise.all(resourcePromises);
            
            return $.html();
        };

        const fetchAndStoreResource = async (resourceUrl) => {
            if (visitedUrls.has(resourceUrl)) return;
            visitedUrls.add(resourceUrl);

            const resourceData = await fetchResource(resourceUrl);
            if (resourceData) {
                const localPath = getLocalPath(resourceUrl);
                downloadedResources.set(localPath, resourceData.data);
            }
        };

        const siteResponse = await fetchResource(normalizedUrl);
        if (siteResponse) {
            const htmlContent = typeof siteResponse.data === 'string' ? siteResponse.data : siteResponse.data.toString();
            const processedHtml = await processHtml(htmlContent, normalizedUrl);
            zip.addFile('index.html', Buffer.from(processedHtml, 'utf-8'));
        } else {
            throw new Error('Falha ao clonar o site. O recurso inicial é inválido.');
        }

        downloadedResources.forEach((data, filePath) => {
            zip.addFile(filePath, Buffer.from(data));
        });

        const zipBuffer = zip.toBuffer();
        const siteName = new URL(normalizedUrl).hostname.replace(/\./g, '_');
        const fileName = `${siteName}_clone.zip`;

        await interaction.editReply({
            content: '**Site clonado com sucesso!**',
            files: [{ attachment: zipBuffer, name: fileName }]
        });

        const { sendLogEmbed } = require('../Eventos/logsManager');
        if (interaction.guildId) {
            await sendLogEmbed(interaction.client, interaction.user.id, interaction.guildId, 'Clonar Site');
        }
    } catch (error) {
        await interaction.editReply({ content: `Erro ao clonar site: ${error.message}` });
    }
    return true;
}

async function handleClonarSiteSelect(interaction) {
    const modal = new ModalBuilder()
        .setCustomId('modal_clonar_site')
        .setTitle('Clonar Site')
        .addComponents(
            new ActionRowBuilder().addComponents(
                new TextInputBuilder()
                    .setCustomId('url_site')
                    .setLabel('URL do Site')
                    .setPlaceholder('Digite a URL completa do site (ex: https://example.com)')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
            )
        );
    await interaction.showModal(modal);
    return true;
}

module.exports = { handleClonarSiteModal, handleClonarSiteSelect };
