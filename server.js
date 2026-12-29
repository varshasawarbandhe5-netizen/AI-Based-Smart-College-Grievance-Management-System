const express = require("express");
const cors = require("cors");
const db = require("./config/db");

const app = express();


// ======================================================
// MIDDLEWARE
// ======================================================

app.use(cors());
app.use(express.json());
app.use(express.static("public"));


// ======================================================
// GRIEVANCE ROUTES
// ======================================================

const grievanceRoutes = require("./routes/grievanceRoutes");

app.use("/api/grievances", grievanceRoutes);


// ======================================================
// AUTH ROUTES
// ======================================================

const authRoutes = require("./routes/authRoutes");

app.use("/api/auth", authRoutes);


// ======================================================
// HOME PAGE
// ======================================================

app.get("/", (req, res) => {

    res.sendFile(__dirname + "/public/index.html");

});


// ======================================================
// SERVER
// ======================================================

const PORT = 5000;

app.listen(PORT, () => {

    console.log(`🚀 Server running on http://localhost:${PORT}`);

});