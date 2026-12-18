const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const auth = require('../controllers/authController');
const { loginLimiter } = require('../middleware/rateLimit');

router.post('/register', auth.register);
router.post('/login', loginLimiter, auth.login);
router.post('/refresh', auth.refresh);
router.post('/logout', requireAuth, auth.logout);
router.get('/me', requireAuth, auth.me);

module.exports = router;
