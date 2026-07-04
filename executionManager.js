const { ButtonBuilder, ActionRowBuilder, ContainerBuilder, SectionBuilder, TextDisplayBuilder } = require('discord.js');

const activeExecutions = new Map();

function isExecutionActive(userId, functionName) {
    const key = `${userId}_${functionName}`;
    return activeExecutions.has(key);
}

function hasAnyActiveExecution(userId, excludeFunctions = []) {
    for (const [key, _] of activeExecutions) {
        if (key.startsWith(`${userId}_`)) {
            const funcName = key.replace(`${userId}_`, '');
            if (!excludeFunctions.includes(funcName)) {
                return funcName;
            }
        }
    }
    return null;
}

function setExecutionActive(userId, functionName) {
    const key = `${userId}_${functionName}`;
    activeExecutions.set(key, true);
}

function removeExecution(userId, functionName) {
    const key = `${userId}_${functionName}`;
    activeExecutions.delete(key);
}

function createStopExecutionMessage(functionName) {
    const container = new ContainerBuilder();

    container.setAccentColor(0xff0000);

    container.addSectionComponents(
        new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder({
                    content: `# Ação em Execução\n\nEssa ação já está sendo executada, clique no botão abaixo para finalizar.`
                })
            )
    );

    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`stop_execution_${functionName}`)
                .setLabel('Parar Execução')
                .setStyle(4)
        )
    );

    return container;
}

module.exports = {
    isExecutionActive,
    hasAnyActiveExecution,
    setExecutionActive,
    removeExecution,
    createStopExecutionMessage
};