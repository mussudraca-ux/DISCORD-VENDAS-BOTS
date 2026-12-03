const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cupom')
    .setDescription('Gerencia cupons')
    .addSubcommand(s => s.setName('criar').setDescription('Cria cupom')
      .addStringOption(o=>o.setName('codigo').setDescription('Código').setRequired(true))
      .addStringOption(o=>o.setName('tipo').setDescription('Tipo').setRequired(true).addChoices({name:'percent',value:'percent'},{name:'fixed',value:'fixed'}))
      .addNumberOption(o=>o.setName('valor').setDescription('Valor desconto').setRequired(true))
      .addIntegerOption(o=>o.setName('usos').setDescription('Máx usos')))
    .addSubcommand(s => s.setName('listar').setDescription('Lista cupons'))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction, ctx) {
    await interaction.deferReply({ flags: 64 }).catch(()=>{});
    const sub = interaction.options.getSubcommand();
    if (sub === 'criar') {
      const c = await ctx.services.coupons.create({
        code: interaction.options.getString('codigo', true),
        type: interaction.options.getString('tipo', true),
        value: interaction.options.getNumber('valor', true),
        maxUses: interaction.options.getInteger('usos') ?? null,
        active: true,
      });
      return interaction.reply({ content: `Cupom criado: ${c.code}`, flags: 64 });
    }
    const list = await ctx.services.coupons.list();
    const body = list.length ? list.map(c=>`• ${c.code} ${c.type}:${c.value} usos:${c.usedCount||0}/${c.maxUses??'∞'} ${c.active?'ativo':'off'}`).join('\n').slice(0,1900) : 'Sem cupons.';
    return interaction.editReply({ content: body });
  }
};
