const { Client, Collection, GatewayIntentBits, Partials, REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { env } = require('./config/env');
const logger = require('./utils/logger');
const { handleInteraction } = require('./handlers/interactionHandler');

async function createClient(ctx) {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessages, GatewayIntentBits.GuildVoiceStates],
    partials: [Partials.Channel]
  });
  client.commands = new Collection();
  const commands = [];
  const commandsDir = path.join(__dirname, 'commands');
  for (const file of fs.readdirSync(commandsDir).filter(f => f.endsWith('.js'))) {
    const cmd = require(path.join(commandsDir, file));
    client.commands.set(cmd.data.name, cmd);
    commands.push(cmd.data.toJSON());
  }
  client.once('ready', async () => {
    try {
      logger.info(`Bot online: ${client.user.tag}`);
      const rest = new REST({ version: '10' }).setToken(env.DISCORD_TOKEN);
      const appId = env.CLIENT_ID || client.user.id;
      const route = env.GUILD_ID
        ? Routes.applicationGuildCommands(appId, env.GUILD_ID)
        : Routes.applicationCommands(appId);
      await rest.put(route, { body: commands });
      logger.info(`Comandos registrados (${commands.length}) em ${env.GUILD_ID ? `guild ${env.GUILD_ID}` : 'global'}.`);
    } catch (e) {
      logger.error('Falha ao registrar comandos', e?.message || e);
    }
  });
  client.on('interactionCreate', (interaction) => handleInteraction(interaction, ctx));
  return client;
}
module.exports = { createClient };