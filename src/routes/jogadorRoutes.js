const validarId = require('../middlewares/validarId');
const { autenticar } = require('../auth');
const authController = require('../controllers/authController');
const { limiteCadastro, limiteLogin } = require('./authRoutes');
const router = require('express').Router();
const controller = require('../controllers/jogadorController');

router.post('/jogadores', limiteCadastro, authController.cadastro);
router.get('/jogadores', controller.listar);
router.get('/jogadores/:id', validarId, controller.buscarPorId);
router.put('/jogadores/:id', autenticar, limiteLogin, validarId, authController.perfil);
router.patch('/jogadores/:id', autenticar, limiteLogin, validarId, authController.perfil);
router.delete('/jogadores/:id', autenticar, limiteLogin, validarId, controller.apagar);

module.exports = router;
