const { Emojis } = require('../DataBaseJson');
const AllEmojis = require('./emojis.json');
const axios = require('axios');

async function fetchEmojis(client) {
    const response = await axios.get(`https://discord.com/api/v9/applications/${client.user.id}/emojis`, {
        headers: {
            Authorization: `Bot ${client.token}`
        }
    });
    return response.data.items;
}

async function createEmoji(client, name, image) {
    let response;

    try {
        response = await axios.post(`https://discord.com/api/v9/applications/${client.user.id}/emojis`, {
            name: name,
            image: image
        }, {
            headers: {
                Authorization: `Bot ${client.token}`
            }
        });

         console.log(`\x1b[32m[Emojis]\x1b[0m Emoji ${name} adicionado!`);
        saveEmojiToDatabase(name, response.data.id)
        return `<:${name}:${response.data.id}>`;
    } catch (error) {
        if (error.response && error.response.data && error.response.data.message === 'You are being rate limited.') {
            const retryAfter = error.response.data.retry_after * 1000; 
            await new Promise(resolve => setTimeout(resolve, retryAfter)); 
            return await createEmoji(client, name, image);
        }
        if (error.response.status === 500) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            return await createEmoji(client, name, image); 
        }

        console.log(`\x1b[31m[Emojis]\x1b[0m Erro ao adicionar o emoji ${name}: ${error.message}`);
        return null; 
    }
}


async function GetEmoji(client, emojiName) {
    const emojis = await fetchEmojis(client);

    const existingEmoji = emojis.find(e => e.name === emojiName);
    if (existingEmoji) {
        if (existingEmoji.animated) {
            return `<a:${emojiName}:${existingEmoji.id}>`;
        } else {
            return `<:${emojiName}:${existingEmoji.id}>`;
        }
    }

    const emojiData = AllEmojis.find(e => e.name === emojiName);
    if (emojiData) {
        return await createEmoji(client, emojiData.name, emojiData.image);
    }
    return null;
}

async function saveEmojiToDatabase(emojiName, emojiId, animated) {
    try {
        Emojis.set(emojiName, animated ? `<a:${emojiName}:${emojiId}>` : `<:${emojiName}:${emojiId}>`);
    } catch (error) {
        console.log(`\x1b[31m[Emojis]\x1b[0m Erro ao salvar o emoji ${emojiName} no banco de dados: ${error.message}`);
    }
}

async function UploadEmojis(client) {
    console.log('\x1b[33m[Emojis]\x1b[0m Iniciando carregamento de emojis...');
    
    const emojis = await fetchEmojis(client);
    const existingNames = new Set(emojis.map(e => e.name));
    let EmojisSalvos = Emojis.fetchAll();
    EmojisSalvos = new Set(Object.keys(EmojisSalvos));
    
    let uploadDB = emojis.filter(emoji => !EmojisSalvos.has(emoji.name)).map(emoji => saveEmojiToDatabase(emoji.name, emoji.id, emoji.animated));
    await Promise.all(uploadDB);
    
    const emojisToUpload = [];
    for (const emoji of AllEmojis) {
        if (!existingNames.has(emoji.name)) {
            try {
                const emojiUrl = emoji.image.replace(/^<a?:\w+:(\d+)>$/, (match, id) => {
                    const animated = match.startsWith('<a:');
                    return `https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}`;
                });
                
                let base64Image;
                if (emojiUrl.startsWith('http')) {
                    const imageResponse = await axios.get(emojiUrl, { responseType: 'arraybuffer' });
                    const imageBuffer = Buffer.from(imageResponse.data);
                    const contentType = imageResponse.headers['content-type'];
                    const extension = contentType.includes('gif') ? 'gif' : 'png';
                    base64Image = `data:image/${extension};base64,${imageBuffer.toString('base64')}`;
                } else {
                    base64Image = emoji.image;
                }
                
                emojisToUpload.push({ name: emoji.name, image: base64Image });
            } catch (error) {
                console.log(`\x1b[31m[Emojis]\x1b[0m Erro ao processar emoji ${emoji.name}: ${error.message}`);
            }
        }
    }
    
    // Fazer upload dos emojis
    const uploads = emojisToUpload.map(emoji => createEmoji(client, emoji.name, emoji.image));
    const results = await Promise.all(uploads);
    
    console.log(`\x1b[32m[Emojis]\x1b[0m ${results.filter(r => r !== null).length} emojis adicionados ao Developer Portal!`);
    return results;
}

module.exports = {
    GetEmoji,
    UploadEmojis
};
