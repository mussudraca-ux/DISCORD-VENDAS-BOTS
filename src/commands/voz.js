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
    await interaction.deferReply({ flags: 64 }).catch(()=>{});
    const sub = interaction.options.getSubcommand();
    const guild = interaction.guild;
    if (!guild) return interaction.editReply({ content: 'Use no servidor.' });

    if (sub === 'entrar') {
      const ch = interaction.options.getChannel('canal') || interaction.member?.voice?.channel;
      if (!ch?.isVoiceBased()) return interaction.editReply({ content: 'Informe um canal de voz ou entre em um.' });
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
      return interaction.editReply({ content: `Conectado em: ${ch.name} (${ch.id})` });
    }

    if (sub === 'sair') {
      const conn = getVoiceConnection(guild.id);
      if (!conn) return interaction.editReply({ content: 'Não estou em call.' });
      try { conn.destroy(); } catch {}
      return interaction.editReply({ content: 'Desconectado da call.' });
    }

    if (sub === 'status') {
      const conn = getVoiceConnection(guild.id);
      const cfg = ctx.env.VOICE_CHANNEL_ID ? `<#${ctx.env.VOICE_CHANNEL_ID}> (${ctx.env.VOICE_CHANNEL_ID})` : 'não configurado';
      return interaction.editReply({ content: `Status: ${conn ? 'conectado' : 'desconectado'}\nCanal configurado: ${cfg}` });
    }
  }
};
