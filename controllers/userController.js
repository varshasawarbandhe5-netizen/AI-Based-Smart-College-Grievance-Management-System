const db = require("../config/db");

const loginUser = (req, res) => {
    const { email } = req.body;

    if (!email) {
        return res.status(400).json({
            message: "Email is required"
        });
    }

    const sql = `
        SELECT
            id,
            name,
            email,
            role,
            department
        FROM users
        WHERE email = ?
    `;

    db.query(sql, [email], (err, results) => {
        if (err) {
            console.log("Login error:", err);

            return res.status(500).json({
                message: "Login failed",
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "User not found"
            });
        }

        const user = results[0];

        res.status(200).json({
            message: "Login successful",
            user: user
        });
    });
};

module.exports = {
    loginUser
};