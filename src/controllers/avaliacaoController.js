const prisma = require('../prisma');
const { erroBanco } = require('../middlewares/validacao');
const { publico, falhar } = require('../auth');
async function criar(req, res) {
  try {
    const registro = await prisma.avaliacao.create({ data: { ...req.body, jogadorId: req.usuario.id } });
    return res.status(201).json(registro);
  } catch (erro) { return erroBanco(erro, res); }
}

async function listar(req, res) {
  try {
    const registros = await prisma.avaliacao.findMany({ include: { jogador: { select: publico } }, orderBy: { id: 'asc' } });
    return res.status(200).json(registros);
  } catch (erro) { return erroBanco(erro, res); }
}

async function buscarPorId(req, res) {
  try {
    const { id } = req.params;
    const registro = await prisma.avaliacao.findUnique({ where: { id: Number(id) }, include: { jogador: { select: publico } } });
    if (!registro) return res.status(404).json({ erro: 'Registro não encontrado.' });
    return res.status(200).json(registro);
  } catch (erro) { return erroBanco(erro, res); }
}

async function atualizar(req, res) {
  try {
    const { id } = req.params;
    const alteracao = await prisma.avaliacao.updateMany({ where: { id: Number(id), jogadorId: req.usuario.id }, data: req.body });
    if (!alteracao.count) return naoAutorizado(req, res);
    const registro = await prisma.avaliacao.findUnique({ where: { id: Number(id) } });
    return res.status(200).json(registro);
  } catch (erro) { return erroBanco(erro, res); }
}

async function apagar(req, res) {
  try {
    const { id } = req.params;
    const exclusao = await prisma.avaliacao.deleteMany({ where: { id: Number(id), jogadorId: req.usuario.id } });
    if (!exclusao.count) return naoAutorizado(req, res);
    return res.status(204).send();
  } catch (erro) { return erroBanco(erro, res); }
}

async function naoAutorizado(req, res) {
  const existe = await prisma.avaliacao.findUnique({ where: { id: Number(req.params.id) }, select: { id: true } });
  return res.status(existe ? 403 : 404).json({ erro: existe ? 'Você só pode alterar suas próprias avaliações.' : 'Registro não encontrado.' });
}
function autor(req, res, next) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) falhar('Envie um objeto JSON.');
  if (req.body.jogadorId !== undefined && Number(req.body.jogadorId) !== req.usuario.id) falhar('Você só pode publicar avaliações na sua conta.', 403);
  if (req.method === 'POST' || req.method === 'PUT' || req.body.jogadorId !== undefined) req.body.jogadorId = req.usuario.id;
  next();
}
module.exports = { criar, listar, buscarPorId, atualizar, apagar, autor };
