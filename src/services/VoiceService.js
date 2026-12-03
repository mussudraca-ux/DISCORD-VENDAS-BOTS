const { joinVoiceChannel, entersState, VoiceConnectionStatus, getVoiceConnection } = require('@discordjs/voice');

class VoiceService {
  constructor(client, env, logger) {
    this.client = client;
    this.env = env;
    this.logger = logger || console;
    this.retryTimer = null;
  }

  bind(client) { this.client = client; }

  async start() { return this.connect(); }
  async ensureConnected() { return this.connect(); }

  async connect() {
    const channelId = this.env.VOICE_CHANNEL_ID;
    if (!channelId) { this.logger.warn('VOICE_CHANNEL_ID não configurado; voz desativada.'); return null; }
    if (!this.client?.isReady()) return null;

    const channel = await this.client.channels.fetch(channelId).catch(() => null);
    if (!channel?.isVoiceBased()) { this.logger.error('Canal de voz inválido/inacessível:', channelId); return null; }

    const existing = getVoiceConnection(channel.guild.id);
    if (existing && existing.state?.status !== VoiceConnectionStatus.Destroyed) {
      this.logger.info(`Já conectado em voz: ${channel.guild.id}`);
      return existing;
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfMute: !!this.env.VOICE_SELF_MUTE,
      selfDeaf: !!this.env.VOICE_SELF_DEAF,
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000),
        ]);
      } catch {
        try { connection.destroy(); } catch {}
        this.scheduleReconnect();
      }
    });

    connection.on(VoiceConnectionStatus.Destroyed, () => this.scheduleReconnect());
    connection.on('error', (e) => this.logger.error('Voice error', e?.message || e));

    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
      this.logger.info(`Conectado na call: ${channel.name} (${channel.id})`);
      return connection;
    } catch (e) {
      this.logger.error('Falha ao conectar na call', e?.message || e);
      try { connection.destroy(); } catch {}
      this.scheduleReconnect();
      return null;
    }
  }

  scheduleReconnect() {
    if (!this.env.VOICE_CHANNEL_ID) return;
    if (this.retryTimer) return;
    this.retryTimer = setTimeout(async () => {
      this.retryTimer = null;
      try { await this.connect(); } catch (e) { this.logger.error('Retry voz falhou', e?.message || e); this.scheduleReconnect(); }
    }, 10_000);
  }
}

module.exports = { VoiceService };
