
const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config.json');

const commands = [];
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        commands.push(command.data.toJSON());
    }
}

const rest = new REST().setToken(config.token);

const GUILD_ID = config.guildId;

(async () => {
    try {
        console.log(`Registrando ${commands.length} comando(s)...`);

        let data;
        

        if (GUILD_ID) {
            data = await rest.put(
                Routes.applicationGuildCommands(config.clientId, GUILD_ID),
                { body: commands },
            );
            console.log(`Comandos registrados no servidor ${GUILD_ID}`);
        } else {

            data = await rest.put(
                Routes.applicationCommands(config.clientId),
                { body: commands },
            );
            console.log('Comandos globais registrados (pode levar até 1 hora para aparecer)');
        }

        console.log(`${data.length} comando(s) registrado(s) com sucesso!`);
    } catch (error) {
        console.error(error);
    }
})();
