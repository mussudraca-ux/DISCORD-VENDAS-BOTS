const { SlashCommandBuilder } = require('discord.js');
const { storeEmbedPanel } = require('../ui/panels');
module.exports = {
  data: new SlashCommandBuilder().setName('loja').setDescription('Publica painel de produto').addStringOption(o=>o.setName('produto').setDescription('ID do produto').setRequired(true)),
  async execute(interaction, ctx) {
    const id = interaction.options.getString('produto', true);
    const product = await ctx.services.products.getById(id);
    if (!product) return interaction.reply({ content: 'Produto não encontrado.', ephemeral: true });
    await interaction.channel.send(storeEmbedPanel(product));
    return interaction.reply({ content: 'Painel publicado.', ephemeral: true });
  }
};