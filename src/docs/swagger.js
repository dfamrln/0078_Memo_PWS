const express = require('express');
const openapi = require('./openapi');

const router = express.Router();
// Aset Swagger UI dimuat dari CDN agar tidak bergantung pada file statis di Vercel
const CDN = 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0';

// Dokumen OpenAPI bisa dibaca Swagger UI, Postman (Import > Link), atau klien lain
router.get('/openapi.json', (req, res) => res.json(openapi));

router.get('/api-docs', (req, res) => {
  res.type('html').send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Memo API - Swagger UI</title>
  <link rel="stylesheet" href="${CDN}/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${CDN}/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function () {
      SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        displayRequestDuration: true,
        validatorUrl: null
      });
    };
  </script>
</body>
</html>`);
});

// Halaman depan diarahkan ke dokumentasi
router.get('/', (req, res) => res.redirect('/api-docs'));

module.exports = router;
