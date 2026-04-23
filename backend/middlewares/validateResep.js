module.exports = (req, res, next) => {
    const { bahan, langkah } = req.body;


if (!bahan || bahan.length === 0) {
    return res.status(400).json({ msg: "Bahan minimal 1 "});

}

if (!langkah || langkah.length === 0) {
    return res.status(400).json({ msg: "Langkah minimal 1" });
}

next();
};