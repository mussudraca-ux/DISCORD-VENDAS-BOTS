# Bot de Vendas Premium para Discord

Reformulação modular do bot legado, com foco em operação local, segurança de fluxo PIX e UI moderna via Components V2.

## Stack
- Node.js 20+
- discord.js v14
- sdk-node-apis-efi (PIX Efí/Gerencianet)
- Persistência JSON atômica (migração segura da source antiga)

## Setup
1. Copie `.env.example` para `.env` e preencha credenciais.
2. Instale dependências:
   ```bash
   npm install
   ```
3. Inicie:
   ```bash
   npm start
   ```

## Comandos
- /painel - painel admin
- /loja produto:<id> - publica painel de produto
- /produto criar|listar|remover - gerencia produtos
- /estoque adicionar|ver - gerencia estoque
- /cupom criar|listar - gerencia cupons
- /voz entrar|sair|status - conecta/desconecta bot na call 24h

## Fluxo de venda
1. Cliente abre painel do produto
2. Seleciona plano/variação
3. Carrinho privado é criado
4. Aplica cupom opcional
5. Gera PIX (QR + copia-e-cola + txid)
6. Confirmação por consulta oficial (`pixDetailCharge`)
7. Entrega automática (chave/link/arquivo/cargo/instrução)
8. Recibo e log
9. Carrinho encerra/expira automaticamente

## Segurança implementada
- Sem credenciais hardcoded; use `.env`
- Confirmação de pagamento apenas por status/valor na API Efí
- Proteção contra duplicidade por txid/pagamento já pago
- Estoque com consumo atômico por mutex + marcação de chave entregue
- Carrinhos expiram automaticamente
- IDs únicos para pedidos/transações

## Migração da source antiga
Na inicialização, `src/database/migrate.js` importa `databases/produtos.json` e `databases/produtos_estq.json` para `src/data/products.json`, preservando dados.

## Estrutura
```text
index.js
src/
  client.js
  commands/
  config/
  database/
  handlers/
  services/
  ui/
  utils/
  data/ (gerado em runtime)
```

## Observações
- Components V2 dependem de suporte do discord.js/runtime; o código usa `flags: 1<<15` (IsComponentsV2).
- Para produção, recomenda-se webhook PIX dedicado e banco robusto (Postgres/SQLite) em evolução futura.
