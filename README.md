# Catálogo de Jogos

API para cadastrar jogadores e suas avaliações de jogos. Projeto final de Linguagem de Programação (CARLPRO), IFSP Câmpus Caraguatatuba.

## Integrantes do Grupo

- Ryan Lucas Souza Santos
- Eike Ignacio Trench

## Tecnologias Utilizadas

- Node.js 20.19 ou superior + Express 5.
- Prisma ORM 6 + MySQL 8.
- Postman (testes de API).
- Git e GitHub.

## Como Rodar o Projeto

1. Clone e entre na pasta:

   ```sh
   git clone https://github.com/ryan44312345/Catalago_de_jogos.git
   cd Catalago_de_jogos
   ```

2. Instale: `npm install`.
3. Inicie seu servidor MySQL e crie o arquivo `.env` na raiz do projeto. Preserve o arquivo se já existir e ajuste usuário, senha, host e porta:

   ```dotenv
   DATABASE_URL="mysql://root:SUA_SENHA@localhost:3306/catalogo_de_jogos"
   PORT=3000
   ```

   Se a senha contiver caracteres especiais, codifique-os na URL (por exemplo, `@` vira `%40` e `#` vira `%23`). O usuário MySQL deve ter permissão para criar o banco e suas tabelas.

4. Execute `npm run dev`. Esse comando gera o cliente Prisma, cria o banco caso ainda não exista, aplica as migrações, executa o seed e inicia o backend com reinício automático ao editar o código.

Para apenas criar/preparar o banco e suas tabelas, execute `npm run db`. O servidor MySQL precisa estar instalado e em execução; esses comandos não instalam nem iniciam o serviço MySQL.

| Comando | Função |
| --- | --- |
| `npm run dev` | Prepara o banco, roda o seed e inicia o backend com nodemon |
| `npm run db` | Gera o cliente Prisma e cria/atualiza o banco com as migrações existentes |
| `npm run db:seed` | Executa apenas o seed |
| `npm run db:migrate -- --name nome_da_alteracao` | Cria e aplica uma nova migração após alterar o schema (desenvolvimento) |
| `npm start` | Inicia somente o backend, com o banco já preparado |

O seed está em `prisma/seed.js` e inclui três jogadores e quatro avaliações. Pode ser executado novamente: reutiliza jogadores pelo email e só adiciona a avaliação de exemplo quando aquele jogador ainda não tem uma avaliação do mesmo jogo. Dados existentes são preservados. Se uma etapa de preparação falhar, o backend não é iniciado; corrija o erro e execute o comando novamente.

As migrações deste projeto agora são exclusivas do MySQL. Um banco SQLite antigo não é convertido nem tem seus dados importados automaticamente. Use um banco MySQL novo para esta configuração.

Servidor: `http://localhost:3000`. A variável `PORT` altera a porta. No PowerShell com scripts desabilitados, use `npm.cmd` e `npx.cmd`.

## Frontend

Abra `http://localhost:3000` após executar `npm run dev`. O Express serve o frontend e a API na mesma porta; não é necessário outro terminal ou processo de build.

A interface em pixel art inclui catálogo de avaliações, busca por jogo/jogador, ordenação por nota, nome ou mais recentes e perfis públicos. Para publicar avaliações, crie uma conta e entre. Cada usuário pode editar e excluir apenas suas próprias avaliações. O email é privado. A exclusão de contas com avaliações vinculadas é bloqueada pelo banco.

Os arquivos ficam em `public/`: `index.html`, `styles.css`, `app.js` e `assets/`. As fontes e imagens são locais. A interface se adapta a celular e desktop, tem foco de teclado, diálogos nativos e estados de carregamento, erro e lista vazia. As ilustrações dos jogos são decorativas, não capas oficiais. A identidade visual está documentada em `DESIGN.md`.

## Contas e perfil

- `/criar-conta`: cadastro com nome, email e senha de 10 a 128 caracteres; já inicia a sessão.
- `/entrar`: login com email e senha.
- `/perfil`: foto enviada do computador, nome público, bio de até 500 caracteres, plataforma e jogo favorito, troca de email, troca de senha e exclusão da conta.
- A foto pode ter até 5 MB no navegador: é recortada e reduzida antes do envio. O backend aceita até 500 KB, verifica a imagem e a converte para WebP de 256 × 256 px, removendo metadados. SVG e URLs externas não são aceitos como avatar.
- Trocar email ou excluir a conta exige a senha atual. Trocar senha revoga todas as sessões anteriores; o navegador atual recebe uma nova sessão. Logout revoga a sessão no banco.

As sessões duram sete dias e persistem no MySQL. O cookie usa `HttpOnly` e `SameSite=Strict`, com `Secure` quando `NODE_ENV=production`. Em produção, sirva a aplicação por HTTPS. As senhas usam scrypt com salt aleatório; o banco guarda somente o hash dos tokens de sessão. Há limite de tentativas, verificação de origem e respostas públicas sem email, senha ou sessões. Referências: [armazenamento de senhas OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), [sessões OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

Os jogadores antigos e os exemplos do seed são preservados sem receber uma senha padrão. Para usar o site, crie sua conta com outro email. Se for necessário ativar um perfil antigo, o administrador local pode executar `npm run conta:ativar -- email@exemplo.com` após confirmar a titularidade: o comando pede a senha sem exibi-la, preserva ID/avaliações e só funciona em contas ainda sem senha. Não é recuperação de senha por email. Contas já ativas devem usar o login normal; envio/verificação de email e recuperação automática de senha não estão implementados.

| Método | Rota | Uso |
| --- | --- | --- |
| POST | `/auth/cadastro` | `{ nome, email, senha }`; cria conta e cookie |
| POST | `/auth/login` | `{ email, senha }`; cria cookie |
| POST | `/auth/logout` | Encerra a sessão atual |
| GET | `/auth/me` | Perfil privado da conta autenticada |
| PATCH | `/auth/perfil` | Edita nome, bio, avatar, plataforma, jogoFavorito e email; trocar email exige senhaAtual |
| PUT | `/auth/senha` | `{ senhaAtual, novaSenha }` |

Todas as escritas usam `Content-Type: application/json` e o cookie da sessão. O frontend envia o cookie automaticamente. A leitura pública do catálogo continua disponível sem login.

## Banco e estrutura

`Jogador` tem id, nome, email único, senhaHash, bio, avatar, plataforma, jogoFavorito e criadoEm. `Sessao` guarda hash do token, jogadorId e expiração. `Avaliacao` tem id, jogo, nota, comentario e jogadorId. O relacionamento é **1:N**: um jogador possui várias avaliações. Exclua as avaliações antes de excluir sua conta.

Fluxo: requisição → logger → rota → validação e sanitização → controller → Prisma → MySQL → resposta.

- `src/routes/`: métodos HTTP e aplicação dos middlewares.
- `src/controllers/`: operações Prisma com async/await e try/catch.
- `src/middlewares/validarDados.js`: campos obrigatórios, tipos, trim e conversão de jogadorId.
- `src/middlewares/validarId.js`: valida os parâmetros :id.
- `src/middlewares/logger.js`: registra data, método e URL no terminal.
- `src/middlewares/validacao.js`: auxiliares de ID e tratamento de erros Prisma.
- `src/server.js`: configura Express e tratamento global de erros.
- `prisma/schema.prisma` e `prisma/migrations/`: modelos e migrações.
- `prisma/seed.js`: dados iniciais de exemplo.

## Rotas Principais da API

| Método | Jogadores | Avaliações | Resultado |
| --- | --- | --- | --- |
| POST | `/jogadores` | `/avaliacoes` | Cadastra, 201 |
| GET | `/jogadores` | `/avaliacoes` | Lista com relacionamentos, 200 |
| GET | `/jogadores/:id` | `/avaliacoes/:id` | Busca com relacionamentos, 200 |
| PUT | `/jogadores/:id` | `/avaliacoes/:id` | Atualiza todos os campos, 200 |
| PATCH | `/jogadores/:id` | `/avaliacoes/:id` | Atualiza campos enviados, 200 |
| DELETE | `/jogadores/:id` | `/avaliacoes/:id` | Exclui, 204 sem corpo |

`GET /status` verifica a disponibilidade da API. Cadastre primeiro um jogador:

```json
{ "nome": "Ana", "email": "ana.nova@exemplo.com", "senha": "Uma frase longa para senha!" }
```

O cadastro também inicia a sessão. Com o cookie recebido, cadastre uma avaliação; o backend usa o ID da conta autenticada:

```json
{ "jogo": "Minecraft", "nota": 9, "comentario": "Muito bom!" }
```

`POST /jogadores` é um alias do cadastro e também exige senha. `PUT/PATCH /jogadores/:id` altera apenas seu próprio perfil. Para excluir a própria conta, envie `{ "senhaAtual": "sua senha" }` em `DELETE /jogadores/:id`. As avaliações não podem ser transferidas a outro jogador.

Textos obrigatórios não podem estar em branco e recebem trim(). Email é normalizado para minúsculas. Nota é um inteiro de 0 a 10. Nome/jogo/email têm até 191 caracteres, bio até 500 e comentários até 10.000. IDs são inteiros positivos dentro do limite do Prisma Int. Campos desconhecidos são rejeitados. PUT de avaliações exige todos os campos; PATCH exige pelo menos um campo válido.

Erros usam `{ "erro": "mensagem" }`: 400 para entrada inválida; 401 sem sessão ou credenciais incorretas; 403 para falta de permissão/origem inválida; 404 para registro ou rota ausente; 409 para email duplicado ou conflito de relacionamento; 413 para corpo muito grande; 415 para tipo de conteúdo inválido; 429 para excesso de tentativas; 500 para falha interna.

## Postman e verificação

Importe [collection-postman.json](collection-postman.json) no Postman (formato 2.1). Com a API ativa, execute as 16 requisições em ordem pelo **Collection Runner**. Ajuste baseUrl se necessário. Os scripts salvam jogadorId e avaliacaoId automaticamente, verificam status, sanitização e relacionamentos, e removem os registros ao final. O email usa um identificador aleatório para permitir novas execuções.

A sequência cobre CRUD das duas tabelas, ID inválido, nota inválida, nome em branco, conflito ao excluir jogador com avaliações e busca de registro excluído. Se a execução for interrompida, registros criados podem permanecer. O arquivo foi gerado para importação; ensaie a execução no Postman antes da apresentação.

Após preparar o banco, execute `npm test` para verificar a collection e os testes de autenticação por HTTP real em portas temporárias. A collection exige cookies habilitados no Postman. Os testes cobrem login/cadastro, cookies, privacidade, autorização entre contas, fotos, alterações de email/senha, revogação/expiração de sessões e concorrência durante a troca de senha. Não é necessário iniciar o servidor separadamente. Usam o banco configurado e limpam seus próprios registros.

## Git e entrega

O .gitignore exclui dependências, .env e eventuais bancos SQLite antigos. Não versione credenciais. Depois de revisar:

```sh
git add .
git commit -m "Versao final da API com middlewares, README e collection do Postman"
git push origin main
```

## Roteiro da apresentação (8 a 10 minutos)

1. Contexto (1–2 min): problema resolvido e relacionamento no schema.
2. Código (2 min): mostrar routes, middlewares, controllers e README; explicar o fluxo até o Prisma.
3. Demonstração (5 min): criar jogador e avaliação (201), listar com relacionamento (200), enviar nota 11 ou ID abc (400), atualizar (200) e excluir avaliação e jogador (204). Mostrar os logs no terminal.

Antes da entrega, confirmar a publicação no GitHub. Antes da apresentação, importar a collection e ensaiar no Postman.
