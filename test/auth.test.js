const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomUUID } = require('node:crypto');
const sharp = require('sharp');
const app = require('../src/server');
const prisma = require('../src/prisma');
const { criarHash, emitirSessao } = require('../src/auth');

test('Contas, perfil, imagem, privacidade, autorizacao e ciclo das sessoes', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const ids = [];
  const email = `auth-${randomUUID()}@exemplo.com`;
  const senha = 'Uma senha de teste longa!';
  const novaSenha = 'Outra senha de teste longa!';
  let cookie = '';
  async function call(path, method = 'GET', data, options = {}) {
    const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', Cookie: options.cookie ?? cookie, ...options.headers }, ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
    const payload = response.status === 204 ? null : await response.json();
    if (options.capture !== false && response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { response, payload };
  }
  try {
    assert.equal((await call('/auth/me')).response.status, 401);
    assert.equal((await call('/avaliacoes', 'POST', { jogo: 'Sem login', nota: 8, comentario: 'Teste' })).response.status, 401);
    assert.equal((await call('/auth/cadastro', 'POST', { nome: 'Teste', email, senha: 'curta' })).response.status, 400);
    assert.equal((await call('/auth/cadastro', 'POST', { nome: 'Teste', email, senha }, { headers: { Origin: 'https://outro-site.example' } })).response.status, 403);
    const signup = await call('/auth/cadastro', 'POST', { nome: '  Teste Jogador  ', email: email.toUpperCase(), senha });
    assert.equal(signup.response.status, 201);
    const id = signup.payload.id; ids.push(id);
    assert.equal(signup.payload.nome, 'Teste Jogador');
    assert.equal(signup.payload.email, email);
    assert.equal(signup.payload.senhaHash, undefined);
    assert.match(signup.response.headers.get('set-cookie'), /HttpOnly/);
    assert.match(signup.response.headers.get('set-cookie'), /SameSite=Strict/);
    const initialCookie = cookie;
    const stored = await prisma.jogador.findUnique({ where: { id } });
    assert.notEqual(stored.senhaHash, senha);
    assert.match(stored.senhaHash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
    const sessions = await prisma.sessao.findMany({ where: { jogadorId: id } });
    assert.equal(sessions.length, 1);
    assert.notEqual(sessions[0].tokenHash, cookie.split('=')[1]);
    assert.equal((await call('/auth/me')).payload.id, id);
    assert.equal((await call('/auth/cadastro', 'POST', { nome: 'Outro', email, senha })).response.status, 409);

    const image = await sharp({ create: { width: 12, height: 8, channels: 3, background: '#293bd9' } }).png().toBuffer();
    const profile = await call('/auth/perfil', 'PATCH', { bio: '  Jogos de aventura e café.  ', plataforma: 'PC', jogoFavorito: 'Portal 2', avatar: `data:image/png;base64,${image.toString('base64')}` });
    assert.equal(profile.response.status, 200);
    assert.equal(profile.payload.bio, 'Jogos de aventura e café.');
    assert.match(profile.payload.avatar, /^data:image\/webp;base64,/);
    const photo = await sharp(Buffer.from(profile.payload.avatar.split(',')[1], 'base64')).metadata();
    assert.equal(photo.width, 256); assert.equal(photo.height, 256);
    assert.equal((await call('/auth/perfil', 'PATCH', { avatar: 'data:image/svg+xml;base64,PHN2Zz4=' })).response.status, 400);
    assert.equal((await call('/auth/perfil', 'PATCH', { avatar: 'data:image/png;base64,YWJj' })).response.status, 400);
    assert.equal((await call('/auth/perfil', 'PATCH', { bio: 'x'.repeat(501) })).response.status, 400);
    assert.equal((await call('/auth/perfil', 'PATCH', { senhaHash: 'invasao' })).response.status, 400);
    for (const path of ['/jogadores', `/jogadores/${id}`]) {
      const { payload } = await call(path);
      const player = Array.isArray(payload) ? payload.find(player => player.id === id) : payload;
      assert.equal(player.email, undefined); assert.equal(player.senhaHash, undefined); assert.equal(player.sessoes, undefined);
      assert.equal(player.bio, 'Jogos de aventura e café.');
    }
    assert.equal((await call('/auth/perfil', 'PATCH', { avatar: null })).payload.avatar, null);
    const review = await call('/avaliacoes', 'POST', { jogo: 'Jogo teste', nota: 9, comentario: 'Uma experiência muito boa.' });
    assert.equal(review.response.status, 201); assert.equal(review.payload.jogadorId, id);
    const reviewId = review.payload.id;
    assert.equal((await call('/avaliacoes', 'PATCH', {})).response.status, 404);
    const listedReview = (await call(`/avaliacoes/${reviewId}`)).payload;
    assert.equal(listedReview.jogador.email, undefined); assert.equal(listedReview.jogador.senhaHash, undefined);
    const other = await call('/auth/cadastro', 'POST', { nome: 'Outra pessoa', email: `other-${randomUUID()}@exemplo.com`, senha }, { capture: false });
    ids.push(other.payload.id);
    const otherCookie = other.response.headers.get('set-cookie').split(';')[0];
    assert.equal((await call(`/jogadores/${id}`, 'PATCH', { nome: 'Invasao' }, { cookie: otherCookie, capture: false })).response.status, 403);
    assert.equal((await call(`/avaliacoes/${reviewId}`, 'PATCH', { comentario: 'Invasao' }, { cookie: otherCookie, capture: false })).response.status, 403);
    assert.equal((await call(`/avaliacoes/${reviewId}`, 'DELETE', undefined, { cookie: otherCookie, capture: false })).response.status, 403);
    assert.equal((await call('/avaliacoes', 'POST', { jogo: 'Invasao', nota: 5, comentario: 'Teste', jogadorId: id }, { cookie: otherCookie, capture: false })).response.status, 403);
    // O cadastro de outra conta com o mesmo navegador revoga a sessão anterior.
    assert.equal((await call('/auth/me', 'GET', undefined, { cookie: initialCookie, capture: false })).response.status, 401);
    assert.equal((await call('/auth/login', 'POST', { email, senha: 'Senha incorreta' })).response.status, 401);
    assert.equal((await call('/auth/login', 'POST', { email, senha })).response.status, 200);
    const loginCookie = cookie;
    const anotherLogin = await call('/auth/login', 'POST', { email, senha }, { cookie: '', capture: false });
    const secondCookie = anotherLogin.response.headers.get('set-cookie').split(';')[0];
    assert.equal((await call('/auth/perfil', 'PATCH', { email: `changed-${email}` })).response.status, 403);
    assert.equal((await call('/auth/senha', 'PUT', { senhaAtual: 'Errada', novaSenha })).response.status, 403);
    assert.equal((await call('/auth/senha', 'PUT', { senhaAtual: senha, novaSenha })).response.status, 204);
    assert.notEqual(cookie, loginCookie);
    assert.equal((await call('/auth/me', 'GET', undefined, { cookie: loginCookie, capture: false })).response.status, 401);
    assert.equal((await call('/auth/me', 'GET', undefined, { cookie: secondCookie, capture: false })).response.status, 401);
    assert.equal((await call('/auth/me')).response.status, 200);
    assert.equal((await call('/auth/login', 'POST', { email, senha })).response.status, 401);
    assert.equal((await call('/auth/perfil', 'PATCH', { email: `changed-${email}`, senhaAtual: novaSenha })).response.status, 200);
    assert.equal((await call('/auth/login', 'POST', { email: `changed-${email}`, senha: novaSenha })).response.status, 200);
    assert.equal((await call(`/jogadores/${id}`, 'DELETE', { senhaAtual: novaSenha })).response.status, 409);
    assert.equal((await call(`/avaliacoes/${reviewId}`, 'DELETE')).response.status, 204);
    const logoutCookie = cookie;
    assert.equal((await call('/auth/logout', 'POST')).response.status, 204);
    assert.equal((await call('/auth/me', 'GET', undefined, { cookie: logoutCookie, capture: false })).response.status, 401);
    assert.equal((await call('/auth/login', 'POST', { email: `changed-${email}`, senha: novaSenha })).response.status, 200);
    assert.equal((await call(`/jogadores/${id}`, 'DELETE', { senhaAtual: novaSenha })).response.status, 204);
    assert.equal((await call('/auth/me')).response.status, 401);
    assert.equal(await prisma.sessao.count({ where: { jogadorId: id } }), 0);
    const expiredHash = (await prisma.sessao.findFirst({ where: { jogadorId: other.payload.id } })).tokenHash;
    await prisma.sessao.update({ where: { tokenHash: expiredHash }, data: { expiraEm: new Date(0) } });
    assert.equal((await call('/auth/me', 'GET', undefined, { cookie: otherCookie, capture: false })).response.status, 401);
    for (const route of ['/entrar', '/criar-conta', '/perfil', '/client.js', '/conta.js', '/conta.css']) assert.equal((await fetch(base + route)).status, 200);
  } finally {
    await prisma.avaliacao.deleteMany({ where: { jogadorId: { in: ids } } });
    await prisma.jogador.deleteMany({ where: { id: { in: ids } } });
    await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
});

test('Login em andamento nao emite sessao se a senha mudar antes da transacao', async () => {
  const senha = 'Senha anterior de teste!';
  const email = `race-${randomUUID()}@exemplo.com`;
  let id;
  try {
    const observado = await prisma.jogador.create({ data: { nome: 'Teste concorrencia', email, senhaHash: await criarHash(senha) } });
    id = observado.id;
    const changedHash = await criarHash('Uma senha nova e diferente!');
    // Reproduz credenciais lidas antes de uma troca de senha concorrente.
    await prisma.jogador.update({ where: { id }, data: { senhaHash: changedHash } });
    await assert.rejects(() => emitirSessao(observado, null), { status: 401 });
    assert.equal(await prisma.sessao.count({ where: { jogadorId: id } }), 0);
  } finally {
    if (id) await prisma.jogador.deleteMany({ where: { id } });
    await prisma.$disconnect();
  }
});
