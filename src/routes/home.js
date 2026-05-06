const express = require('express');
const pug = require('pug');

const router = express.Router();

router.get('/', (req, res) => {
    const html = pug.renderFile('src/views/home.pug', { title: 'Página de inicio' });
    res.send(html);
});

module.exports = router;