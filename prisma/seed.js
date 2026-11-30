const prisma = require('../src/prisma');

const jogadores = [
  {
    nome: 'Ana Silva',
    email: 'ana@exemplo.com',
    avaliacoes: [
      { jogo: 'Minecraft', nota: 9, comentario: 'Muito bom para construir e explorar com amigos.' },
      { jogo: 'Stardew Valley', nota: 10, comentario: 'Relaxante e cheio de coisas para descobrir.' }
    ]
  },
  {
    nome: 'Bruno Santos',
    email: 'bruno@exemplo.com',
    avaliacoes: [
      { jogo: 'Portal 2', nota: 10, comentario: 'Quebra-cabecas criativos e um otimo modo cooperativo.' }
    ]
  },
  {
    nome: 'Carla Oliveira',
    email: 'carla@exemplo.com',
    avaliacoes: [
      { jogo: 'Hollow Knight', nota: 9, comentario: 'Exploracao e trilha sonora excelentes.' }
    ]
  }
];

async function main() {
  await prisma.$transaction(async tx => {
    for (const { avaliacoes, ...dados } of jogadores) {
      const jogador = await tx.jogador.upsert({
        where: { email: dados.email },
        update: {},
        create: dados
      });

      for (const avaliacao of avaliacoes) {
        const existente = await tx.avaliacao.findFirst({
          where: { jogadorId: jogador.id, jogo: avaliacao.jogo }
        });
        if (!existente) {
          await tx.avaliacao.create({
            data: { ...avaliacao, jogadorId: jogador.id }
          });
        }
      }
    }
  });
  console.log('[SEED OK] Jogadores e avaliacoes de exemplo prontos.');
}

main()
  .catch(erro => {
    console.error('[SEED ERRO] Nao foi possivel popular o banco:', erro.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
