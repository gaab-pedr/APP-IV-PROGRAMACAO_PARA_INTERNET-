# Amabile Chocolates — site público + administração

Projeto full-stack da Amabile Chocolates. A versão mantém o catálogo responsivo e acrescenta persistência real em SQLite, registro de encomendas no servidor, login administrativo e painel de gerenciamento.

## Requisitos

- Node.js 18 ou superior;
- npm;
- navegador moderno.

## Instalação local

```bash
cd Amabile_Chocolates_Site
cp .env.example .env
npm install
npm start
```

Abra `http://localhost:3000` para o site público e `http://localhost:3000/admin` para o painel.

Na primeira execução, o servidor cria automaticamente `data/amabile.sqlite`, as tabelas e os seis produtos iniciais. O banco não é versionado no Git; ele é gerado localmente para evitar publicar dados de clientes.

## Primeiro acesso administrativo

Valores iniciais do `.env.example`:

```text
E-mail: admin@amabile.local
Senha: Amabile@2026!
```

Troque `ADMIN_EMAIL` e `ADMIN_PASSWORD` no arquivo `.env` antes de usar em produção. A autenticação usa sessão em cookie HttpOnly e hash de senha com `crypto.scrypt`.

## O que foi implementado

### Site público

- catálogo carregado pela API e mantido com fallback para `produtos.js` quando o HTML é aberto sem servidor;
- detalhes completos do produto: descrição, peso, ingredientes e alérgenos;
- filtros por categoria, busca, ordenação e sacola;
- formulário de encomenda com validação;
- registro da encomenda no servidor com protocolo, cliente, telefone, data desejada, mensagem, itens e total;
- fallback para WhatsApp somente quando a API estiver indisponível.

### Banco de dados

SQLite com as tabelas:

- `admins`: usuários administrativos;
- `products`: catálogo, preços, estoque, detalhes, imagem e status ativo;
- `orders`: histórico de solicitações e status;
- `order_items`: itens e valores congelados no momento do pedido;
- `sessions`: sessões administrativas com validade.

### Painel administrativo

- login e logout;
- indicadores de quantidade e valor total de encomendas;
- histórico de encomendas com protocolo, cliente, itens, total e data;
- alteração de status: recebido, em análise, confirmado, em produção, pronto, concluído ou cancelado;
- cadastro, edição, desativação e estoque de produtos;
- edição de preço, descrição, peso, ingredientes, alérgenos, imagem, selo, categoria e ativo/inativo.

## API principal

- `GET /api/products` — catálogo público;
- `GET /api/products/:id` — detalhe público;
- `POST /api/orders` — registra uma encomenda;
- `POST /api/auth/login` — login administrativo;
- `POST /api/auth/logout` — encerra sessão;
- `GET /api/admin/dashboard` — indicadores;
- `GET/POST/PUT/DELETE /api/admin/products` — gerenciamento de produtos;
- `GET/PATCH /api/admin/orders` — histórico e status;
- `GET /api/health` — verificação do servidor e banco.

## Estrutura relevante

```text
index.html / style.css / app.js / produtos.js   site público
admin.html / admin.css / admin.js                painel
server.js                                       API + SQLite + autenticação
data/amabile.sqlite                             banco criado na execução
.env.example                                    configuração inicial
```

Esta entrega é adequada para avaliação local. Para produção, configure HTTPS, senha forte, backup do SQLite, controle de acesso adicional e armazenamento apropriado para imagens.
