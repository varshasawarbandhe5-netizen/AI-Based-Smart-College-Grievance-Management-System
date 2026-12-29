const express = require("express");
const db = require("../config/db");

const router = express.Router();


// ======================================================
// LOGIN
// ======================================================

router.post("/login", (req, res) => {

    const { email, password } = req.body;

    // Check input
    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required."
        });
    }


    // Find user
    const sql = `
        SELECT id, name, email, password, role, department
        FROM users
        WHERE email = ?
        LIMIT 1
    `;

    db.query(sql, [email], (err, results) => {

        if (err) {
            console.error("Login database error:", err);

            return res.status(500).json({
                message: "Database error."
            });
        }


        // User not found
        if (results.length === 0) {

            return res.status(401).json({
                message: "Invalid email or password."
            });

        }


        const user = results[0];


        // Check password
        if (user.password !== password) {

            return res.status(401).json({
                message: "Invalid email or password."
            });

        }


        // Remove password before sending response
        delete user.password;


        // Login successful
        res.status(200).json({
            message: "Login successful",
            user: user
        });

    });

});


module.exports = router;