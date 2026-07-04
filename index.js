const { Client, GatewayIntentBits, Collection, ActivityType } = require('discord.js');
const fs = require('fs');
const path = require('path');
const config = require('./config.json');
const { handlePainelButtons } = require('./handlers/buttonHandler');
const { handlePainelModals } = require('./handlers/modalHandler');
const { handlePainelSelect } = require('./handlers/selectHandler');
const { cleanExpiredConfigs } = require('./Functions/tempDatabase');
const { restoreActiveConfigs } = require('./Functions/configRestorer');
const { validateAndCleanDatabases } = require('./Functions/databaseManager');
const { UploadEmojis } = require('./FunctionEmojis/EmojisFunction');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

client.commands = new Collection();

const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    }
}

client.once('ready', async () => {
    console.log(`Bot online como ${client.user.tag}`);
    
    const statuses = [
        { name: ".gg/movence", type: ActivityType.Custom },
        { name: "System de Tools", type: ActivityType.Custom },
        { name: "Config by: 85k2 https://discord.gg/movence", type: ActivityType.Custom }
    ];

    let i = 0;
    setInterval(() => {
        client.user.setPresence({
            activities: [statuses[i]],
            status: 'online'
        });
        i = (i + 1) % statuses.length;
    }, 10000);

    const { restaurarPlanosAposReinicio } = require('./Functions/keysManager');
    await restaurarPlanosAposReinicio(client);

    await validateAndCleanDatabases();
    await restoreActiveConfigs();
    await UploadEmojis(client);

    const { restoreAutoBumps } = require('./Functions/autoBumpManager');
    await restoreAutoBumps();

    const { verificarPlanosExpirados } = require('./Functions/keysManager');
    setInterval(async () => {
        await verificarPlanosExpirados(client);
    }, 60000);

    setInterval(() => {
        cleanExpiredConfigs(86400000);
        validateAndCleanDatabases();
    }, 3600000);
});

client.on('interactionCreate', async interaction => {
    if (interaction.isChatInputCommand()) {
        const command = client.commands.get(interaction.commandName);
        if (!command) return;

        try {
            await command.execute(interaction);
        } catch (error) {
            console.error("Erro no comando:", error.message);
            if (error.code !== 10062) {
                const reply = { content: 'Erro ao executar o comando.', ephemeral: true };
                try {
                    if (interaction.replied || interaction.deferred) {
                        await interaction.followUp(reply);
                    } else {
                        await interaction.reply(reply);
                    }
                } catch (e) {}
            }
        }
    }

    if (interaction.isButton()) {
        try {
            const handled = await handlePainelButtons(interaction);
            if (!handled) {
                const command = client.commands.get('painel');
                if (command && command.handleButton) {
                    await command.handleButton(interaction);
                }
            }
        } catch (error) {
            if (error.code !== 10062) console.error("Erro no botão:", error.message);
        }
    }

    if (interaction.isModalSubmit()) {
        try {
            const handled = await handlePainelModals(interaction);
            if (!handled) {
                const command = client.commands.get('painel');
                if (command && command.handleModal) {
                    await command.handleModal(interaction);
                }
            }
        } catch (error) {
            if (error.code !== 10062) console.error("Erro no modal:", error.message);
        }
    }

    if (interaction.isStringSelectMenu()) {
        try {
            if (interaction.customId === 'funcoes_select') {
                await handlePainelSelect(interaction);
                return;
            }
            if (interaction.customId === 'select_log_config') {
                await handlePainelSelect(interaction);
                return;
            }
            if (interaction.customId === 'gerenciar_ferramenta_manutencao') {
                const { handleGerenciarFerramentaManutencaoSelect } = require('./handlers/selectHandler');
                await handleGerenciarFerramentaManutencaoSelect(interaction);
                return;
            }
            if (interaction.customId === 'rpc_editar_botao_select') {
                const { handleRpcEditarBotaoSelect } = require('./handlers/selectHandler');
                await handleRpcEditarBotaoSelect(interaction);
                return;
            }
        } catch (error) {
            if (error.code !== 10062) console.error("Erro no select:", error.message);
        }
    }
});

client.login(config.token);
