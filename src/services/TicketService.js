const { ChannelType, PermissionFlagsBits } = require('discord.js');

class TicketService {
  constructor(db, env) {
    this.stores = (this.db && this.db.stores) ? this.db.stores : (db.stores || db);
    if (this.db) this.db.stores = this.stores; this.db = db; this.env = env; }
  async create({ guild, userId, reason, categoryId }) {
    const cat = categoryId || this.env.TICKETS_CATEGORY_ID;
    const name = `ticket-${userId.slice(-4)}-${Date.now().toString().slice(-4)}`.toLowerCase();
    const channel = await guild.channels.create({
      name, type: ChannelType.GuildText, parent: cat || undefined,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: userId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
      ],
    });
    await this.db.stores.tickets.update(all => { all[channel.id] = { id: channel.id, userId, guildId: guild.id, reason, status: 'open', createdAt: new Date().toISOString() }; return all; });
    return channel;
  }
  async close(channelId) {
    await this.db.stores.tickets.update(all => { if (all[channelId]) all[channelId].status = 'closed'; return all; });
  }
}
module.exports = { TicketService };
