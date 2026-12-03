const { SlashCommandBuilder } = require('discord.js');
const { storeEmbedPanel, storeMultiPanel } = require('../ui/panels');
module.exports = {
  data: new SlashCommandBuilder().setName('loja').setDescription('Publica vitrine de produtos')
    .addStringOption(o=>o.setName('produto').setDescription('ID do produto (opcional, vazio = vitrine completa)').setRequired(false)),
  async execute(interaction, ctx) {
    await interaction.deferReply({ flags: 64 });
    const id = interaction.options.getString('produto');
    if (id) {
      const product = await ctx.services.products.getById(id);
      if (!product) return interaction.editReply({ content: 'Produto n?o encontrado.' });
      await interaction.channel.send(storeEmbedPanel(product));
      return interaction.editReply({ content: 'Painel do produto publicado.' });
    }
    const products = await ctx.services.products.list();
    if (!products.length) return interaction.editReply({ content: 'Nenhum produto cadastrado.' });
    await interaction.channel.send(storeMultiPanel(products));
    return interaction.editReply({ content: 'Vitrine com todos os produtos publicada.' });
  }
};
