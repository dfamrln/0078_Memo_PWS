const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const pin = require('../controllers/pinController');
const { pinLimiter } = require('../middleware/rateLimit');

router.use(requireAuth, authorize('user'));
router.post('/', pin.setPin);
router.post('/verify', pinLimiter, pin.verify);
router.post('/reset', pinLimiter, pin.reset);

module.exports = router;
