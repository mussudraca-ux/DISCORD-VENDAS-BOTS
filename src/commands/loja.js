const { SlashCommandBuilder } = require('discord.js');
const { storeEmbedPanel } = require('../ui/panels');
module.exports = {
  data: new SlashCommandBuilder().setName('loja').setDescription('Publica painel de produto').addStringOption(o=>o.setName('produto').setDescription('ID do produto').setRequired(true)),
  async execute(interaction, ctx) {
    await interaction.deferReply({ flags: 64 }).catch(()=>{});
    const id = interaction.options.getString('produto', true);
    const product = await ctx.services.products.getById(id);
    if (!product) return interaction.editReply({ content: 'Produto não encontrado.' });
    await interaction.channel.send(storeEmbedPanel(product));
    return interaction.editReply({ content: 'Painel publicado.' });
  }
};