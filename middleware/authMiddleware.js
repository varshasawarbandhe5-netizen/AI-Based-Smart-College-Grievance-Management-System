const db = require("../config/db");


// ======================================================
// VERIFY USER
// ======================================================

const verifyUser = (req, res, next) => {

    const userId = req.headers["x-user-id"];

    if (!userId) {
        return res.status(401).json({
            message: "User ID is required. Please login first."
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
        WHERE id = ?
    `;

    db.query(sql, [userId], (err, results) => {

        if (err) {
            console.log("Authentication error:", err);

            return res.status(500).json({
                message: "Authentication failed",
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(401).json({
                message: "Invalid user."
            });
        }

        req.user = results[0];

        next();
    });
};


// ======================================================
// VERIFY HOD
// ======================================================

const verifyHOD = (req, res, next) => {

    if (!req.user) {
        return res.status(401).json({
            message: "User authentication required."
        });
    }

    if (req.user.role !== "hod") {
        return res.status(403).json({
            message: "Access denied. HOD access required."
        });
    }

    next();
};


// ======================================================
// VERIFY PRINCIPAL
// ======================================================

const verifyPrincipal = (req, res, next) => {

    if (!req.user) {
        return res.status(401).json({
            message: "User authentication required."
        });
    }

    if (req.user.role !== "principal") {
        return res.status(403).json({
            message: "Access denied. Principal access required."
        });
    }

    next();
};


// ======================================================
// VERIFY HOD OR PRINCIPAL
// ======================================================

const verifyHODOrPrincipal = (req, res, next) => {

    if (!req.user) {
        return res.status(401).json({
            message: "User authentication required."
        });
    }

    if (
        req.user.role !== "hod" &&
        req.user.role !== "principal"
    ) {
        return res.status(403).json({
            message:
                "Access denied. HOD or Principal access required."
        });
    }

    next();
};


// ======================================================
// EXPORT
// ======================================================

module.exports = {
    verifyUser,
    verifyHOD,
    verifyPrincipal,
    verifyHODOrPrincipal
};