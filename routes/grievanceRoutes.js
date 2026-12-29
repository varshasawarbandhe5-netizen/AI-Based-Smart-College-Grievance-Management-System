const express = require("express");
const router = express.Router();

const {
    createGrievance,
    getUserGrievances,
    getGrievanceById,
    updateGrievanceStatus,
    getAllGrievances,
    getDepartmentGrievances,
    getGrievanceTimeline,
    escalateGrievance
} = require("../controllers/grievanceController");

const {
    verifyUser,
    verifyHOD,
    verifyPrincipal,
    verifyHODOrPrincipal
} = require("../middleware/authMiddleware");


// ======================================================
// SUBMIT GRIEVANCE
// ======================================================

router.post(
    "/submit",
    verifyUser,
    createGrievance
);


// ======================================================
// GET USER GRIEVANCES
// ======================================================

router.get(
    "/user/:userId",
    verifyUser,
    getUserGrievances
);


// ======================================================
// GET SINGLE GRIEVANCE DETAILS
// ======================================================

router.get(
    "/details/:id",
    verifyUser,
    getGrievanceById
);


// ======================================================
// PRINCIPAL - GET ALL GRIEVANCES
// ======================================================

router.get(
    "/all",
    verifyUser,
    verifyPrincipal,
    getAllGrievances
);


// ======================================================
// HOD - GET DEPARTMENT GRIEVANCES
// ======================================================

router.get(
    "/department/:department",
    verifyUser,
    verifyHOD,
    getDepartmentGrievances
);


// ======================================================
// HOD / PRINCIPAL - UPDATE STATUS
// ======================================================

router.put(
    "/status/:id",
    verifyUser,
    verifyHODOrPrincipal,
    updateGrievanceStatus
);

// ======================================================
// GET GRIEVANCE STATUS TIMELINE
// ======================================================

router.get(
    "/timeline/:id",
    verifyUser,
    getGrievanceTimeline
);

// ======================================================
// STUDENT - ESCALATE GRIEVANCE
// ======================================================

router.post(
    "/escalate/:id",
    verifyUser,
    escalateGrievance
);

// ======================================================
// GET USER NOTIFICATIONS
// ======================================================

router.get(
    "/notifications/:userId",
    verifyUser,
    (req, res) => {

        const db = require("../config/db");

        const userId =
            req.params.userId;

        if (
            Number(req.user.id) !==
            Number(userId)
        ) {
            return res.status(403).json({
                message:
                    "Access denied. You can view only your own notifications."
            });
        }

        const sql = `
            SELECT
                id,
                grievance_id,
                message,
                is_read,
                created_at
            FROM notifications
            WHERE user_id = ?
            ORDER BY id DESC
        `;

        db.query(
            sql,
            [userId],
            (err, results) => {

                if (err) {

                    console.log(
                        "Error fetching notifications:",
                        err
                    );

                    return res.status(500).json({
                        message:
                            "Failed to fetch notifications",
                        error:
                            err.message
                    });
                }

                res.status(200).json({
                    message:
                        "Notifications fetched successfully",
                    notifications:
                        results
                });
            }
        );
    }
);


// ======================================================
// MARK NOTIFICATION AS READ
// ======================================================

router.put(
    "/notifications/read/:id",
    verifyUser,
    (req, res) => {

        const db = require("../config/db");

        const notificationId =
            req.params.id;

        const sql = `
            UPDATE notifications
            SET is_read = TRUE
            WHERE id = ?
              AND user_id = ?
        `;

        db.query(
            sql,
            [
                notificationId,
                req.user.id
            ],
            (err, result) => {

                if (err) {

                    console.log(
                        "Error marking notification as read:",
                        err
                    );

                    return res.status(500).json({
                        message:
                            "Failed to mark notification as read."
                    });
                }

                if (
                    result.affectedRows === 0
                ) {
                    return res.status(404).json({
                        message:
                            "Notification not found."
                    });
                }

                res.status(200).json({
                    message:
                        "Notification marked as read."
                });
            }
        );
    }
);


module.exports = router;