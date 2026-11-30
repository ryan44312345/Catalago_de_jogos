const validarId = require('../middlewares/validarId');
const { validarAvaliacao } = require('../middlewares/validarDados');
const router = require('express').Router();
const controller = require('../controllers/avaliacaoController');
const { autenticar } = require('../auth');

router.post('/avaliacoes', autenticar, controller.autor, validarAvaliacao, controller.criar);
router.get('/avaliacoes', controller.listar);
router.get('/avaliacoes/:id', validarId, controller.buscarPorId);
router.put('/avaliacoes/:id', autenticar, validarId, controller.autor, validarAvaliacao, controller.atualizar);
router.patch('/avaliacoes/:id', autenticar, validarId, controller.autor, validarAvaliacao, controller.atualizar);
router.delete('/avaliacoes/:id', autenticar, validarId, controller.apagar);

module.exports = router;
