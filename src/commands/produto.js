const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('produto')
    .setDescription('Gerencia produtos')
    .addSubcommand(s => s.setName('criar').setDescription('Cria produto')
      .addStringOption(o=>o.setName('nome').setDescription('Nome').setRequired(true))
      .addNumberOption(o=>o.setName('preco').setDescription('Preço').setRequired(true))
      .addStringOption(o=>o.setName('tipo').setDescription('Tipo entrega').addChoices(
        {name:'AUTO_KEY', value:'AUTO_KEY'},{name:'MANUAL', value:'MANUAL'},{name:'ROLE', value:'ROLE'},{name:'FILE', value:'FILE'},{name:'LINK', value:'LINK'}))
      .addStringOption(o=>o.setName('descricao').setDescription('Descrição'))
      .addStringOption(o=>o.setName('entrega').setDescription('Valor entrega (roleId/link)')))
    .addSubcommand(s => s.setName('listar').setDescription('Lista produtos'))
    .addSubcommand(s => s.setName('remover').setDescription('Remove produto').addStringOption(o=>o.setName('id').setDescription('ID produto').setRequired(true)))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction, ctx) {
    await interaction.deferReply({ flags: 64 }).catch(()=>{});
    const sub = interaction.options.getSubcommand();
    if (sub === 'criar') {
      const p = await ctx.services.products.create({
        name: interaction.options.getString('nome', true),
        price: interaction.options.getNumber('preco', true),
        deliveryType: interaction.options.getString('tipo') || 'MANUAL',
        description: interaction.options.getString('descricao') || '',
        deliveryValue: interaction.options.getString('entrega') || '',
        active: true,
      });
      return interaction.reply({ content: `Produto criado: ${p.name} (ID: ${p.id})`, flags: 64 });
    }
    if (sub === 'listar') {
      const ps = await ctx.services.products.list();
      const body = ps.length ? ps.map(p => `• ${p.name} | R$${p.price} | ${p.deliveryType} | ${p.active?'ativo':'inativo'} | \`${p.id}\``).join('\n').slice(0, 1900) : 'Nenhum produto.';
      return interaction.editReply({ content: body });
    }
    if (sub === 'remover') {
      const id = interaction.options.getString('id', true);
      await ctx.services.products.remove(id);
      return interaction.reply({ content: `Produto removido: ${id}`, flags: 64 });
    }
  }
};
