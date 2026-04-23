const express = require("express");
const cors = require ("cors");
const app = express();

app.use(cors());
app.use(express.json());

const resepRoutes = require("./routes/resep.routes");
app.use("/api/resep", resepRoutes);

app.listen(5000, () => {
    console.log("Server running on port 5000");
});
