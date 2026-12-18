const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const checklist = require('../controllers/checklistController');

// Daftar dan tambah item ada di /api/catatan/:id/checklist (lihat catatanRoutes)
router.use(requireAuth, authorize('user'));
router.put('/:id', checklist.update);
router.delete('/:id', checklist.remove);

module.exports = router;
