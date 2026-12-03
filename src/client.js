const { Client, Collection, GatewayIntentBits, Partials, REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
const { env } = require('./config/env');
const logger = require('./utils/logger');
const { handleInteraction } = require('./handlers/interactionHandler');

async function createClient(ctx) {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.DirectMessages, GatewayIntentBits.GuildVoiceStates],
    partials: [Partials.Channel],
  });

  client.commands = new Collection();
  const commandsDir = path.join(__dirname, 'commands');
  for (const f of fs.readdirSync(commandsDir).filter(x => x.endsWith('.js'))) {
    const cmd = require(path.join(commandsDir, f));
    if (cmd?.data?.name) client.commands.set(cmd.data.name, cmd);
  }
  ctx.commands = client.commands;

  client.once('clientReady', async () => {
    logger.info(`Bot online: ${client.user.tag}`);
    try {
      const commands = [];
      for (const f of fs.readdirSync(commandsDir).filter(x => x.endsWith('.js'))) {
        const cmd = require(path.join(commandsDir, f));
        if (cmd?.data) commands.push(cmd.data.toJSON());
      }
      const rest = new REST({ version: '10' }).setToken(env.DISCORD_TOKEN);
      const appId = env.DISCORD_CLIENT_ID || client.user.id;
      if (env.GUILD_ID) {
        try {
          await rest.put(Routes.applicationGuildCommands(appId, env.GUILD_ID), { body: commands });
          logger.info(`${commands.length} comandos registrados (guild ${env.GUILD_ID})`);
        } catch (e) {
          logger.warn('Registro guild falhou, tentando global', e?.message || e);
          await rest.put(Routes.applicationCommands(appId), { body: commands });
          logger.info(`${commands.length} comandos registrados (global fallback)`);
        }
      } else {
        await rest.put(Routes.applicationCommands(appId), { body: commands });
        logger.info(`${commands.length} comandos registrados (global)`);
      }
    } catch (e) {
      logger.error('Falha ao registrar comandos', e?.message || e);
    }
  });
  client.on('error', (e) => logger.error('client error', e?.stack || e?.message || e));
  client.on('warn', (m) => logger.warn('client warn', m));
  client.on('interactionCreate', (interaction) => { handleInteraction(interaction, ctx).catch((e) => logger.error('interactionCreate error', e?.stack || e?.message || e)); });
  return client;
}
module.exports = { createClient };
