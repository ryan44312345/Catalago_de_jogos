const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const { promisify } = require('node:util');
const prisma = require('./prisma');

const scryptAsync = promisify(scrypt);
const COOKIE = 'catalogo_session';
const DURACAO = 7 * 24 * 60 * 60 * 1000;
const opcoesCookie = { httpOnly: true, sameSite: 'strict', secure: process.env.NODE_ENV === 'production', path: '/' };
const publico = { id: true, nome: true, bio: true, avatar: true, plataforma: true, jogoFavorito: true, criadoEm: true };
const privado = { ...publico, email: true };
const opcoesScrypt = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
const hashFalso = '0'.repeat(32) + ':' + '0'.repeat(128);

function falhar(mensagem, status = 400) { const erro = new Error(mensagem); erro.status = status; throw erro; }
function hashToken(token) { return createHash('sha256').update(token).digest('hex'); }
async function criarHash(senha) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(senha, salt, 64, opcoesScrypt);
  return `${salt}:${hash.toString('hex')}`;
}
async function verificarSenha(senha, salvo) {
  const [salt, esperado] = (salvo || hashFalso).split(':');
  const hash = await scryptAsync(senha, salt, 64, opcoesScrypt);
  return timingSafeEqual(hash, Buffer.from(esperado, 'hex')) && Boolean(salvo);
}
function tokenDaRequisicao(req) {
  const token = (req.headers.cookie || '').split(';').map(parte => parte.trim()).find(parte => parte.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
function novaSessao(jogadorId) {
  const token = randomBytes(32).toString('hex');
  return { token, data: { tokenHash: hashToken(token), jogadorId, expiraEm: new Date(Date.now() + DURACAO) } };
}
function definirCookie(res, token) { res.cookie(COOKIE, token, { ...opcoesCookie, maxAge: DURACAO }); }
function limparCookie(res) { res.clearCookie(COOKIE, opcoesCookie); }
async function bloquearConta(tx, id) {
  const contas = await tx.$queryRaw`SELECT id, senhaHash FROM Jogador WHERE id = ${id} FOR UPDATE`;
  if (!contas.length) falhar('Esta conta não está mais disponível. Entre novamente.', 401);
  return contas[0];
}
async function emitirSessao(usuario, tokenAnterior) {
  const sessao = novaSessao(usuario.id);
  await prisma.$transaction(async tx => {
    const atual = await bloquearConta(tx, usuario.id);
    if (atual.senhaHash !== usuario.senhaHash) falhar('A senha mudou durante o acesso. Entre novamente.', 401);
    await tx.sessao.deleteMany({ where: { OR: [{ expiraEm: { lte: new Date() } }, ...(tokenAnterior ? [{ tokenHash: hashToken(tokenAnterior) }] : [])] } });
    await tx.sessao.create({ data: sessao.data });
  });
  return sessao.token;
}
async function autenticar(req, res, next) {
  const token = tokenDaRequisicao(req);
  if (!token) return res.status(401).json({ erro: 'Entre na sua conta para continuar.' });
  const sessao = await prisma.sessao.findUnique({ where: { tokenHash: hashToken(token) }, include: { jogador: { select: privado } } });
  if (!sessao || sessao.expiraEm <= new Date()) {
    limparCookie(res);
    return res.status(401).json({ erro: 'Sua sessão expirou. Entre novamente.' });
  }
  req.usuario = sessao.jogador;
  req.sessaoHash = sessao.tokenHash;
  next();
}
function mesmaOrigem(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origem = req.get('origin');
  if (req.get('sec-fetch-site') === 'cross-site' || (origem && origem !== `${req.protocol}://${req.get('host')}`)) return res.status(403).json({ erro: 'Origem da requisição não permitida.' });
  if (!/^application\/json(?:\s*;|$)/i.test(req.get('content-type') || '')) return res.status(415).json({ erro: 'Envie os dados como application/json.' });
  next();
}

module.exports = { publico, privado, falhar, criarHash, verificarSenha, novaSessao, emitirSessao, definirCookie, limparCookie, tokenDaRequisicao, hashToken, bloquearConta, autenticar, mesmaOrigem };
