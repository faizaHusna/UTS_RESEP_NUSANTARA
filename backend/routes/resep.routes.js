const express = require("express");
const router = express.Router();
const controller = require("../controllers/resep.controller");

router.get("/", controller.getAllResep);
router.get("/:id", controller.getResepById);
router.post("/", controller.createResep);
router.put("/:id", controller.updateResep);
router.delete("/:id", controller.deleteResep);

module.exports = router;