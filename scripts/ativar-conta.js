const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');
const prisma = require('../src/prisma');
const { criarHash } = require('../src/auth');

// Uso exclusivo do administrador local para perfis criados antes da autenticação.
// A senha é lida sem eco e nunca é aceita como argumento ou exibida no terminal.
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Uso: npm run conta:ativar -- email@exemplo.com');
  const conta = await prisma.jogador.findUnique({ where: { email }, select: { id: true, senhaHash: true } });
  if (!conta) throw new Error('Conta não encontrada.');
  if (conta.senhaHash) throw new Error('Esta conta já está ativa. Use o login normal.');
  if (!process.stdin.isTTY) throw new Error('Abra um terminal interativo para digitar a senha.');
  const silencioso = new Writable({ write(chunk, encoding, done) { done(); } });
  const terminal = createInterface({ input: process.stdin, output: silencioso, terminal: true });
  let senha, confirmacao;
  try {
    process.stdout.write('Nova senha (10 a 128 caracteres, entrada oculta): ');
    senha = await terminal.question('');
    process.stdout.write('\nConfirme a senha: ');
    confirmacao = await terminal.question('');
    process.stdout.write('\n');
  } finally { terminal.close(); }
  if (!senha || senha.length < 10 || senha.length > 128 || !senha.trim()) throw new Error('A senha deve ter de 10 a 128 caracteres.');
  if (senha !== confirmacao) throw new Error('As senhas não conferem.');
  const senhaHash = await criarHash(senha);
  const resultado = await prisma.jogador.updateMany({ where: { id: conta.id, senhaHash: null }, data: { senhaHash } });
  if (!resultado.count) throw new Error('Esta conta já foi ativada por outro processo.');
  console.log('Conta ativada. Entre no site com o email e a senha escolhida.');
}
main().catch(erro => { console.error(erro.message); process.exitCode = 1; }).finally(() => prisma.$disconnect());
