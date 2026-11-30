const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const controller = require('../controllers/authController');
const { autenticar } = require('../auth');

const limiteLogin = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-8', legacyHeaders: false, skipSuccessfulRequests: true, message: { erro: 'Muitas tentativas. Aguarde 15 minutos antes de tentar novamente.' } });
const limiteCadastro = rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false, message: { erro: 'Muitas contas criadas. Tente novamente mais tarde.' } });

router.post('/auth/cadastro', limiteCadastro, controller.cadastro);
router.post('/auth/login', limiteLogin, controller.login);
router.post('/auth/logout', controller.logout);
router.get('/auth/me', autenticar, controller.me);
router.patch('/auth/perfil', autenticar, limiteLogin, controller.perfil);
router.put('/auth/senha', autenticar, limiteLogin, controller.senha);

module.exports = { router, limiteCadastro, limiteLogin };
