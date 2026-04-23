const db = require("../config/db");

// GET /api/resep

const getAllResep = async (req, res) => {
   try {
    const { kategori, difficulty, page = 1, limit = 6 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let baseQuery = 'FROM resep WHERE 1=1';
    const params = [];

    if (kategori) {
        baseQuery += ' AND kategori = ?';
        params.push(kategori);
    }
    if (difficulty) {
        baseQuery += ' AND difficulty = ?';
        params.push(difficulty);
    }

    // COUNT
    const [countRows] = await db.query(
        `SELECT COUNT(*) as total ${baseQuery}`,
        params
    );
    const total = countRows[0].total;

    // DATA
    const [resep] = await db.query(
        `SELECT * ${baseQuery} ORDER BY id DESC LIMIT ? OFFSET ?`,
        [...params, parseInt(limit), offset]
         
    );
    
    // DETAIL bahan & Langkah
    const resepWithDetails = await Promise.all(
        resep.map(async (r) => {
            const [bahan] = await db.query(
                'SELECT nama FROM bahan WHERE resep_id = ? ORDER BY urutan',
                [r.id]
            );

            const [langkah] = await db.query(
                'SELECT deskripsi FROM langkah WHERE resep_id = ? ORDER BY urutan',
                [r.id]
            );

            return {
                ...r,
                bahan: bahan.map((b) => b.nama),
                langkah: langkah.map((l) => l.deskripsi),
            };
        })
    );

         res.json({
            success: true,
            data: resepWithDetails,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit))

            }
         });

        } catch (err) {
            res.status(500).json({ success: false, message: err.message });
        }
    };

    // Get api/resep/:id
    const getResepById = async (req, res) => {
        try {
            const { id } = req.params;

            const [rows] = await db.query(
                'SELECT * FROM resep WHERE id = ?',
                [id]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Resep tidak ditemukan'
                });
            }

            const resep = rows[0];

            const [bahan] = await db.query(
                'SELECT nama FROM bahan WHERE resep_id = ? ORDER BY urutan',
                [id]
            );

            const [langkah] = await db.query(
                'SELECT deskripsi FROM langkah WHERE  resep_id = ? ORDER BY urutan',
                [id]
            );

            res.json({
                success: true,
                data: {
                    ...resep,
                    bahan: bahan.map((b) => b.nama),
                    langkah: langkah.map((l) => l.deskripsi),
                },
            });

        } catch (err) {
            res.status(500).json({ success: false, message: err.message});
        }
    };

    //POST /api/resep
    const createResep = async (req, res) => {
        const conn = await db.getConnection();

        try {
            await conn.beginTransaction();

            const {
                nama,
                asal,
                kategori,
                difficulty,
                waktu,
                porsi,
                bahan,
                langkah
            } = req.body;

            // VALIDASI
            if (!nama || !kategori || !bahan || !langkah) {
                return res.status(400).json({
                    success: false,
                    message: 'Data tidak lengkap'
                });
            }

            // INSERT RESEP
            const [result] = await conn.query(
                'INSERT INTO resep (nama, asal, kategori, difficulty, waktu, porsi) VALUES (?, ?, ?, ?, ?, ?)',
                [
                    nama,
                    asal || 'Indonesia',
                    kategori,
                    difficulty || 'Mudah',
                    waktu || 30,
                    porsi || 4
                ]
            );

            const resepId = result.insertId;

            // INSERT BAHAN
            const bahanValues = bahan
            .filter((b) => b.trim() !== '')
            .map((b, i) => [resepId, b.trim(), i + 1]);

            if (bahanValues.length > 0) {
                await conn.query(
                    'INSERT INTO bahan (resep_id, nama, urutan) VALUES ?',
                    [bahanValues]
                );

            }

            // INSERT LANGKAH
            const langkahValues = langkah
            .filter((l) => l.trim() !== '')
            .map((l, i) => [resepId, l.trim(), i + 1]);

            if (langkahValues.length > 0) {
                await conn.query(
                    'INSERT INTO langkah (resep_id, deskripsi, urutan) VALUES ?', 
                    [langkahValues]
                );
            }

            await conn.commit();

            res.status(201).json({
                success:true,
                message: 'Resep berhasil ditambahkan',
                data: { id: resepId },
            });

        } catch (err) {
            await conn.rollback();
            res.status(500).json({ success: false, message: err.message });
        } finally {
            conn.release();
        }
    };

    // PUT api
    const updateResep = async (req, res) => {
        const conn = await db.getConnection();

        try {
            await conn.beginTransaction();

            const { id } = req.params;
            const {
                nama,
                asal,
                kategori,
                difficulty,
                waktu,
                porsi,
                bahan,
                langkah
            } = req.body;

            const [exists] = await conn.query(
                'SELECT id FROM resep WHERE id = ?',
                [id]
            );

            if (exists.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Resep tidak ditemukan'
                });
            }

            //UPDATE RESEP
            await conn.query(
                'UPDATE resep SET nama=?, asal=?, kategori=?, difficulty=?, waktu=?, porsi=? WHERE id=?', 
                [nama, asal, kategori, difficulty, waktu, porsi, id]
            );

            // HAPUS LAMA
            await conn.query('DELETE FROM bahan WHERE resep_id = ?',[id]);
            await conn.query('DELETE FROM langkah WHERE resep_id = ?' , [id]);

            // INSERT ULANG BAHAN
            const bahanValues = bahan
            .filter((b) => b.trim())
            .map((b, i) => [id, b.trim(), i + 1]);

            if (bahanValues.length > 0) {
                await conn.query(
                    'INSERT INTO bahan (resep_id, nama, urutan) VALUES?',
                    [bahanValues]
                );

            }

            // INSERT ULANG LANGKAH
            const langkahValues = langkah
            .filter((l) => l.trim())
            .map((l, i) => [id, l.trim(), i + 1]);

            if (langkahValues.length > 0) {
                await conn.query(
                    'INSERT INTO langkah (resep_id, deskripsi, urutan) VALUES ?',
                    [langkahValues]
                );
            }

            await conn.commit();

            res.json({
                success: true,
                message: 'Resep berhasil diupdate'
            });

            } catch (err) {
                await conn.rollback();
                res.status(500).json({ success: false, message: err.message });
            } finally {
                conn.release();
            }

        };

        // DELETE api
        const deleteResep = async (req, res) => {
            const conn = await db.getConnection();

            try {
                await conn.beginTransaction();

                const { id } = req.params;

                const [exists] = await conn.query(
                    'SELECT id FROM resep WHERE id = ?', [id]
                );

                if (exists.length === 0) {
                    return res.status(404).json({
                        success: false,
                        message: 'Resep tidak ditemukan'
                    });
                }

                await conn.query('DELETE FROM bahan WHERE resep_id = ?', [id]);
                await conn.query('DELETE FROM langkah WHERE resep_id = ?', [id]);
                await conn.query('DELETE FROM resep WHERE id = ?', [id]);

                await conn.commit();

                res.json({
                    success: true,
                    message: 'Resep berhasil dihapus'

                });
            } catch (err) {
                await conn.rollback();
                res.status(500).json({ success: false, message: err.message }); 
            } finally {
                conn.release();
            }
        };

        module.exports = {
            getAllResep,
            getResepById,
            createResep,
            updateResep,
            deleteResep

        };
