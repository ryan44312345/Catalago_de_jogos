const logger = require('./middlewares/logger');
const express = require('express');
const path = require('node:path');
const jogadorRoutes = require('./routes/jogadorRoutes');
const avaliacaoRoutes = require('./routes/avaliacaoRoutes');
const { router: authRoutes } = require('./routes/authRoutes');
const { mesmaOrigem } = require('./auth');

const app = express();
const PORTA = process.env.PORT || 3000;

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'"
  });
  if (req.path.startsWith('/auth') || req.path.startsWith('/jogadores') || req.path.startsWith('/avaliacoes')) res.set('Cache-Control', 'no-store');
  next();
});
app.use(mesmaOrigem);
app.use(express.json({ limit: '1mb' }));
app.use(logger);
app.use(express.static(path.join(__dirname, '../public')));
app.get(['/entrar', '/criar-conta', '/perfil'], (req, res) => res.sendFile(path.join(__dirname, '../public/conta.html')));
app.use(authRoutes);
app.use(jogadorRoutes);
app.use(avaliacaoRoutes);

app.get('/status', (req, res) => {
  return res.json({ status: 'API Online - Catálogo de Jogos' });
});

app.use((req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));
app.use((erro, req, res, next) => {
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });
  if (erro.type === 'entity.too.large') return res.status(413).json({ erro: 'Arquivo muito grande. Envie uma foto menor.' });
  if (erro.code === 'P2002') return res.status(409).json({ erro: 'Email já cadastrado.' });
  if (erro.status && erro.status >= 400 && erro.status < 500) return res.status(erro.status).json({ erro: erro.message });
  console.error(erro);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
});

if (require.main === module) app.listen(PORTA, () => {
  console.log(`[SERVIDOR OK] Rodando em http://localhost:${PORTA}`);
});
module.exports = app;
