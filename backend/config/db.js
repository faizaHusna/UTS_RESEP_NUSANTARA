const mysql = require("mysql2/promise");

const db = mysql.createPool({
    host: "localhost",
    user: "root",
    password:"",
    database:"resep_db"
});

db.getConnection()
    .then(() => console.log("DB Connected"))
    .catch(err => console.error("DB Connection Error:", err.message));

module.exports = db;