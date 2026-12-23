const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const { chatLimiter } = require('../middleware/rateLimit');
const chat = require('../controllers/chatController');

// Asisten Memo hanya membaca catatan milik user yang login
router.use(requireAuth, authorize('user'));
router.post('/', chatLimiter, chat.chat);

module.exports = router;
