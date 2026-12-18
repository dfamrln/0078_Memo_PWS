const { fail } = require('../utils/response');

// Otorisasi berbasis role. Memo hanya punya satu role: 'user' (SRS, REQ-OTO).
// Role dibaca dari access token (diisi requireAuth), tidak pernah dari body klien.
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return fail(res, 403, 'Anda tidak memiliki akses ke fitur ini');
    }
    return next();
  };
}

module.exports = { authorize };
