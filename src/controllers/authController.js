const sharp = require('sharp');
const prisma = require('../prisma');
const { privado, falhar, criarHash, verificarSenha, novaSessao, emitirSessao, definirCookie, limparCookie, tokenDaRequisicao, hashToken, bloquearConta } = require('../auth');

function objeto(body, permitidos) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) falhar('Envie um objeto JSON.');
  if (!Object.keys(body).length) falhar('Informe os dados.');
  if (Object.keys(body).some(campo => !permitidos.includes(campo))) falhar('Campo desconhecido.');
}
function texto(valor, campo, max, obrigatorio = true) {
  if (typeof valor !== 'string' || (obrigatorio && !valor.trim()) || valor.trim().length > max) falhar(`${campo}: informe um texto ${obrigatorio ? 'não vazio ' : ''}com até ${max} caracteres.`);
  return valor.trim();
}
function emailValido(valor) {
  const email = texto(valor, 'Email', 191).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falhar('Informe um email válido.');
  return email;
}
function senhaValida(valor) {
  if (typeof valor !== 'string' || valor.length < 10 || valor.length > 128 || !valor.trim()) falhar('A senha deve ter entre 10 e 128 caracteres.');
  return valor;
}
async function avatarValido(valor) {
  if (valor === null) return null;
  if (typeof valor !== 'string' || valor.length > 750000 || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(valor)) falhar('Envie uma foto PNG, JPEG ou WebP de até 500 KB.');
  const buffer = Buffer.from(valor.slice(valor.indexOf(',') + 1), 'base64');
  if (buffer.length > 500000) falhar('A foto deve ter até 500 KB.');
  try {
    const image = sharp(buffer, { limitInputPixels: 16000000, animated: false });
    const metadata = await image.metadata();
    if (!['png', 'jpeg', 'webp'].includes(metadata.format)) falhar('Formato de imagem inválido.');
    const avatar = await image.rotate().resize(256, 256, { fit: 'cover' }).webp({ quality: 80 }).toBuffer();
    return `data:image/webp;base64,${avatar.toString('base64')}`;
  } catch { falhar('Não foi possível ler a foto. Escolha outra imagem PNG, JPEG ou WebP.'); }
}
async function cadastro(req, res) {
  objeto(req.body, ['nome', 'email', 'senha']);
  const nome = texto(req.body.nome, 'Nome', 191);
  const email = emailValido(req.body.email);
  const senha = senhaValida(req.body.senha);
  if (await prisma.jogador.findUnique({ where: { email }, select: { id: true } })) falhar('Email já cadastrado.', 409);
  const senhaHash = await criarHash(senha);
  const tokenAnterior = tokenDaRequisicao(req);
  const { usuario, sessao } = await prisma.$transaction(async tx => {
    const usuario = await tx.jogador.create({ data: { nome, email, senhaHash }, select: privado });
    const sessao = novaSessao(usuario.id);
    if (tokenAnterior) await tx.sessao.deleteMany({ where: { tokenHash: hashToken(tokenAnterior) } });
    await tx.sessao.create({ data: sessao.data });
    return { usuario, sessao };
  });
  definirCookie(res, sessao.token);
  return res.status(201).json(usuario);
}
async function login(req, res) {
  objeto(req.body, ['email', 'senha']);
  const email = emailValido(req.body.email);
  if (typeof req.body.senha !== 'string' || req.body.senha.length > 128) falhar('Email ou senha incorretos.', 401);
  const usuario = await prisma.jogador.findUnique({ where: { email } });
  if (!await verificarSenha(req.body.senha, usuario?.senhaHash)) falhar('Email ou senha incorretos.', 401);
  const token = await emitirSessao(usuario, tokenDaRequisicao(req));
  definirCookie(res, token);
  return res.json(await prisma.jogador.findUnique({ where: { id: usuario.id }, select: privado }));
}
async function logout(req, res) {
  const token = tokenDaRequisicao(req);
  if (token) await prisma.sessao.deleteMany({ where: { tokenHash: hashToken(token) } });
  limparCookie(res);
  return res.status(204).send();
}
function me(req, res) { return res.json(req.usuario); }
async function perfil(req, res) {
  if (req.params.id && Number(req.params.id) !== req.usuario.id) falhar('Você só pode editar seu próprio perfil.', 403);
  objeto(req.body, ['nome', 'email', 'bio', 'avatar', 'plataforma', 'jogoFavorito', 'senhaAtual']);
  const data = {};
  if (req.body.nome !== undefined) data.nome = texto(req.body.nome, 'Nome', 191);
  if (req.body.bio !== undefined) data.bio = texto(req.body.bio, 'Bio', 500, false);
  if (req.body.plataforma !== undefined) data.plataforma = texto(req.body.plataforma, 'Plataforma', 40, false);
  if (req.body.jogoFavorito !== undefined) data.jogoFavorito = texto(req.body.jogoFavorito, 'Jogo favorito', 191, false);
  if (req.body.avatar !== undefined) data.avatar = await avatarValido(req.body.avatar);
  if (req.body.email !== undefined) data.email = emailValido(req.body.email);
  const trocaEmail = data.email && data.email !== req.usuario.email;
  let senhaConfirmada;
  if (trocaEmail) {
    const conta = await prisma.jogador.findUnique({ where: { id: req.usuario.id } });
    if (typeof req.body.senhaAtual !== 'string' || req.body.senhaAtual.length > 128 || !await verificarSenha(req.body.senhaAtual, conta.senhaHash)) falhar('Informe a senha atual para alterar o email.', 403);
    senhaConfirmada = conta.senhaHash;
  }
  if (!Object.keys(data).length) falhar('Informe um campo do perfil para atualizar.');
  const usuario = await prisma.$transaction(async tx => {
    if (trocaEmail && (await bloquearConta(tx, req.usuario.id)).senhaHash !== senhaConfirmada) falhar('A senha mudou durante a atualização. Entre novamente.', 401);
    const usuario = await tx.jogador.update({ where: { id: req.usuario.id }, data, select: privado });
    if (trocaEmail) await tx.sessao.deleteMany({ where: { jogadorId: req.usuario.id, tokenHash: { not: req.sessaoHash } } });
    return usuario;
  });
  return res.json(usuario);
}
async function senha(req, res) {
  objeto(req.body, ['senhaAtual', 'novaSenha']);
  senhaValida(req.body.novaSenha);
  const conta = await prisma.jogador.findUnique({ where: { id: req.usuario.id } });
  if (typeof req.body.senhaAtual !== 'string' || req.body.senhaAtual.length > 128 || !await verificarSenha(req.body.senhaAtual, conta.senhaHash)) falhar('Senha atual incorreta.', 403);
  const senhaHash = await criarHash(req.body.novaSenha);
  const sessao = novaSessao(conta.id);
  await prisma.$transaction(async tx => {
    const alteracao = await tx.jogador.updateMany({ where: { id: conta.id, senhaHash: conta.senhaHash }, data: { senhaHash } });
    if (!alteracao.count) falhar('A senha foi alterada em outra sessão. Entre novamente.', 409);
    await tx.sessao.deleteMany({ where: { jogadorId: conta.id } });
    await tx.sessao.create({ data: sessao.data });
  });
  definirCookie(res, sessao.token);
  return res.status(204).send();
}

module.exports = { cadastro, login, logout, me, perfil, senha };
