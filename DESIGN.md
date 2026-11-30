# Catálogo de Jogos

A referência visual é a imagem `Abertura.png` fornecida pelo usuário: papel claro, títulos vermelhos em pixel art, console azul e pequenos detalhes geométricos. A interface é um catálogo operável, com dados reais da API e formulários de jogadores e avaliações.

## Sistema visual

- Fundo: `#f5f0e4`; texto: `#201f2c`; texto secundário: `#656151`.
- Ações primárias: azul `#293bd9`; destaque e exclusão: vermelho `#df2720`.
- Fonte de títulos e detalhes: Silkscreen, hospedada em `public/assets/silkscreen.ttf`, com licença OFL no mesmo diretório. Textos e formulários usam Arial/Helvetica para leitura.
- Linhas de 1–2 px, cantos retos, botões com pelo menos 40–47 px de altura, foco azul visível e diálogos nativos.
- Conteúdo limitado a 1440 px, com margens de 56, 32 ou 22 px. Catálogo em três, duas ou uma coluna conforme o espaço disponível.
- Movimento restrito a feedback de botões e carregamento; respeita `prefers-reduced-motion`.

## Composição

Alternativas consideradas: índice de jogos com navegação lateral; mural de avaliações sem abertura; abertura tipográfica seguida de catálogo filtrável. A terceira reúne a identidade do cartaz e o uso frequente da API.

Assinatura: título pixel e ilustração do console / resumo real da comunidade / avaliações e jogadores com busca e ordenação / contexto acadêmico do projeto.

Busca, ordenação e troca de lista são locais. Criação, edição e exclusão persistem na API Express. O catálogo é público; publicar e gerenciar avaliações exige login. O cabeçalho alterna entre entrar/criar conta e avatar/meu perfil/sair. Nome, avatar, bio, plataforma e jogo favorito são públicos; email e credenciais são privados.

As rotas `/entrar` e `/criar-conta` mantêm a identidade com uma abertura pixel e formulário ao lado, empilhados no celular. `/perfil` reúne uma prévia do jogador e configurações de perfil público, email, senha e exclusão da conta. Fotos são enviadas do computador, com prévia antes de salvar. Sucesso, erros e envio em andamento têm mensagens próprias.

## Estados e verificação

Carregamento, falha de conexão com nova tentativa, catálogo vazio, busca sem resultados, envio em andamento e erros de formulário têm tratamentos explícitos. Registros usados como conteúdo são sempre obtidos da API; as ilustrações são decorativas e não representam capas oficiais.

Verificados: sintaxe do JavaScript, entrega dos assets por HTTP e testes existentes de CRUD contra MySQL. Revisão de código independente. Renderização visual e interação em navegador não foram verificadas nesta sessão.

## Imagens

`public/assets/console.png` e `public/assets/worlds.png` foram geradas com a ferramenta integrada de imagens. Prompts e origem estão em `public/assets/README.md`.
