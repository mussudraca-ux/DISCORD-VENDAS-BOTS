const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { joinVoiceChannel, getVoiceConnection } = require('@discordjs/voice');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('voz')
    .setDescription('Controla conexão do bot em canal de voz')
    .addSubcommand(s => s.setName('entrar').setDescription('Conecta na call').addChannelOption(o => o.setName('canal').setDescription('Canal de voz').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)))
    .addSubcommand(s => s.setName('sair').setDescription('Sai da call'))
    .addSubcommand(s => s.setName('status').setDescription('Mostra status da call'))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  async execute(interaction, ctx) {
    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;
    if (!guild) return interaction.reply({ content: 'Use no servidor.', ephemeral: true });

    if (sub === 'entrar') {
      const ch = interaction.options.getChannel('canal') || interaction.member?.voice?.channel;
      if (!ch?.isVoiceBased()) return interaction.reply({ content: 'Informe um canal de voz ou entre em um.', ephemeral: true });
      const existing = getVoiceConnection(guild.id);
      if (existing) try { existing.destroy(); } catch {}
      const conn = joinVoiceChannel({
        channelId: ch.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
        selfMute: !!ctx.env.VOICE_SELF_MUTE,
        selfDeaf: !!ctx.env.VOICE_SELF_DEAF,
      });
      ctx.services.voice = ctx.services.voice || { bind(){} };
      ctx.env.VOICE_CHANNEL_ID = ch.id; // runtime
      return interaction.reply({ content: `Conectado em: ${ch.name} (${ch.id})`, ephemeral: true });
    }

    if (sub === 'sair') {
      const conn = getVoiceConnection(guild.id);
      if (!conn) return interaction.reply({ content: 'Não estou em call.', ephemeral: true });
      try { conn.destroy(); } catch {}
      return interaction.reply({ content: 'Desconectado da call.', ephemeral: true });
    }

    if (sub === 'status') {
      const conn = getVoiceConnection(guild.id);
      const cfg = ctx.env.VOICE_CHANNEL_ID ? `<#${ctx.env.VOICE_CHANNEL_ID}> (${ctx.env.VOICE_CHANNEL_ID})` : 'não configurado';
      return interaction.reply({ content: `Status: ${conn ? 'conectado' : 'desconectado'}\nCanal configurado: ${cfg}`, ephemeral: true });
    }
  }
};
