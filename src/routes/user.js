const express = require("express");
const router = express.Router();


router.get("/users", (req, res) => {
    res.send("Lista de usuarios");
});

router.get("/users/:id", (req, res) => {
    const userId = req.params.id;
    res.send(`Detalles del usuario con ID: ${userId}`);
});

module.exports = router;
