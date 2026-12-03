const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { THEME } = require('../config/theme');
const { container, text, sep, row, button } = require('../ui/components');

module.exports = {
  data: new SlashCommandBuilder().setName('painel').setDescription('Abre o painel administrativo').setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction, ctx) {
    await interaction.deferReply({ flags: 64 }).catch(()=>{});
    const panel = { flags: 1<<15, components: [container([
      text(`## ${THEME.emojis.admin} Painel administrativo\nGerencie a loja com segurança e consistência visual.`), sep(),
      row(button('admin:products','Produtos','primary','📦'), button('admin:stock','Estoque','secondary','📊'), button('admin:coupons','Cupons','secondary','🎟️')),
      row(button('admin:orders','Pedidos','secondary','🧾'), button('admin:customers','Clientes','secondary','👥'), button('admin:config','Configurações','secondary','⚙️')),
      row(button('admin:publish','Publicar produto','success','📢'), button('admin:tickets','Tickets','secondary','🎫'))
    ], THEME.colors.primary)] };
    return interaction.editReply({ ...panel });
  }
};