async function checkTokenValidity(interaction, token, userId) {
    const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

    try {
        const response = await fetch('https://discord.com/api/v10/users/@me', {
            headers: {
                'Authorization': token
            }
        });

        if (!response.ok) {
            const { removeToken } = require('./tokenManager');
            removeToken(userId);
            return false;
        }

        return true;
    } catch (error) {
        const { removeToken } = require('./tokenManager');
        removeToken(userId);
        return false;
    }
}

module.exports = { checkTokenValidity };