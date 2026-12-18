const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { authorize } = require('../middleware/role');
const pin = require('../controllers/pinController');

router.use(requireAuth, authorize('user'));
router.post('/', pin.setPin);
router.post('/verify', pin.verify);
router.post('/reset', pin.reset);

module.exports = router;
