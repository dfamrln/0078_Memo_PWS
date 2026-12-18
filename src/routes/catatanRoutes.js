const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const catatan = require('../controllers/catatanController');
const checklist = require('../controllers/checklistController');

router.use(requireAuth);
router.get('/', catatan.list);
router.post('/', catatan.create);
router.get('/:id', catatan.detail);
router.put('/:id', catatan.update);
router.patch('/:id/status', catatan.updateStatus);
router.delete('/:id', catatan.remove);
router.get('/:id/checklist', checklist.list);
router.post('/:id/checklist', checklist.create);

module.exports = router;
