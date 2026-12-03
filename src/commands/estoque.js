const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('estoque')
    .setDescription('Gerencia estoque AUTO_KEY')
    .addSubcommand(s => s.setName('adicionar').setDescription('Adiciona itens')
      .addStringOption(o=>o.setName('produto').setDescription('ID produto').setRequired(true))
      .addStringOption(o=>o.setName('itens').setDescription('Itens separados por vírgula ou quebra de linha').setRequired(true)))
    .addSubcommand(s => s.setName('ver').setDescription('Ver estoque').addStringOption(o=>o.setName('produto').setDescription('ID produto').setRequired(true)))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction, ctx) {
    await interaction.deferReply({ flags: 64 }).catch(()=>{});
    const sub = interaction.options.getSubcommand();
    const pid = interaction.options.getString('produto', true);
    if (sub === 'adicionar') {
      const raw = interaction.options.getString('itens', true);
      const items = raw.split(/\r?\n|,|;/).map(s=>s.trim()).filter(Boolean);
      const r = await ctx.services.stock.add(pid, items);
      return interaction.reply({ content: `Estoque ${pid}: +${r.added} (total ${r.total})`, flags: 64 });
    }
    if (sub === 'ver') {
      const p = await ctx.services.products.get(pid);
      const count = await ctx.services.stock.count(pid, p?.defaultPlanId || null);
      return interaction.reply({ content: `Estoque ${pid}: ${count} itens`, flags: 64 });
    }
  }
};
