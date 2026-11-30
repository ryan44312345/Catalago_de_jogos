const prisma = require('../prisma');
const { erroBanco } = require('../middlewares/validacao');
const { publico, falhar, verificarSenha, limparCookie, bloquearConta } = require('../auth');

async function listar(req, res) {
  try {
    const registros = await prisma.jogador.findMany({ select: { ...publico, avaliacoes: true }, orderBy: { id: 'asc' } });
    return res.status(200).json(registros);
  } catch (erro) { return erroBanco(erro, res); }
}

async function buscarPorId(req, res) {
  try {
    const { id } = req.params;
    const registro = await prisma.jogador.findUnique({ where: { id: Number(id) }, select: { ...publico, avaliacoes: true } });
    if (!registro) return res.status(404).json({ erro: 'Registro não encontrado.' });
    return res.status(200).json(registro);
  } catch (erro) { return erroBanco(erro, res); }
}

async function apagar(req, res) {
  if (Number(req.params.id) !== req.usuario.id) falhar('Você só pode excluir sua própria conta.', 403);
  const conta = await prisma.jogador.findUnique({ where: { id: req.usuario.id }, select: { senhaHash: true } });
  if (typeof req.body?.senhaAtual !== 'string' || req.body.senhaAtual.length > 128 || !await verificarSenha(req.body.senhaAtual, conta.senhaHash)) falhar('Informe a senha atual para excluir a conta.', 403);
  try {
    const { id } = req.params;
    await prisma.$transaction(async tx => {
      if ((await bloquearConta(tx, Number(id))).senhaHash !== conta.senhaHash) falhar('A senha mudou durante a exclusão. Entre novamente.', 401);
      await tx.jogador.delete({ where: { id: Number(id) } });
    });
    limparCookie(res);
    return res.status(204).send();
  } catch (erro) { if (erro.status) throw erro; return erroBanco(erro, res); }
}

module.exports = { listar, buscarPorId, apagar };
