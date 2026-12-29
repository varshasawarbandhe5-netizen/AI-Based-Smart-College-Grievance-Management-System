const db = require("../config/db");


// ======================================================
// DEPARTMENT ROUTING FUNCTION
// ======================================================

const getDepartmentGrievances = (req, res) => {
    const requestedDepartment = req.params.department;
    const loggedInUser = req.user;

    // Check logged-in user
    if (!loggedInUser) {
        return res.status(401).json({
            message: "User authentication required"
        });
    }

    // Check requested department
    if (!requestedDepartment) {
        return res.status(400).json({
            message: "Department is required"
        });
    }

    // Normalize HOD department
    let hodDepartment = loggedInUser.department;

    if (hodDepartment === "CM" || hodDepartment === "IT") {
        hodDepartment = "CM/IT";
    }

    // Normalize requested department
    let departmentValues = [requestedDepartment];

    if (
        requestedDepartment === "CM" ||
        requestedDepartment === "IT"
    ) {
        departmentValues = ["CM/IT"];
    }

    // HOD can access only their own department
    if (
        loggedInUser.role === "hod" &&
        !departmentValues.includes(hodDepartment)
    ) {
        return res.status(403).json({
            message:
                "Access denied. You can view only your department grievances."
        });
    }

    // Fetch department grievances
    const sql = `
        SELECT
            id,
            user_id,
            title,
            description,
            location,
            category,
            department,
            priority,
            status,
            is_anonymous,
            admin_response
        FROM grievances
        WHERE department IN (?)
        ORDER BY id DESC
    `;

    db.query(sql, [departmentValues], (err, results) => {
        if (err) {
            console.log(
                "Error fetching department grievances:",
                err
            );

            return res.status(500).json({
                message: "Failed to fetch department grievances",
                error: err.message
            });
        }

        // Hide user_id for anonymous grievances
        const safeResults = results.map((grievance) => {
            if (Number(grievance.is_anonymous) === 1) {
                const { user_id, ...safeGrievance } = grievance;
                return safeGrievance;
            }

            return grievance;
        });

        return res.status(200).json({
            message: "Department grievances fetched successfully",
            department: requestedDepartment,
            grievances: safeResults
        });
    });
};

 // ======================================================
// DEPARTMENT ROUTING FOR NEW GRIEVANCES
// ======================================================

const getDepartmentRouting = (text) => {
    const message = String(text || "").toLowerCase();

    // Central Computer Center
    if (
        message.includes("server") ||
        message.includes("campus network") ||
        message.includes("central computer center")
    ) {
        return {
            category: "Central Computer Center Issue",
            department: "CCC",
            priority: "High"
        };
    }

    // AI Department
    if (
        message.includes("ai lab") ||
        message.includes("machine learning") ||
        message.includes("artificial intelligence")
    ) {
        return {
            category: "AI / Machine Learning Issue",
            department: "AI",
            priority: "High"
        };
    }

    // Computer / IT issues
    if (
        message.includes("computer") ||
        message.includes("software") ||
        message.includes("internet") ||
        message.includes("network") ||
        message.includes("laptop")
    ) {
        return {
            category: "Computer / IT Issue",
            department: "CM/IT",
            priority: "High"
        };
    }

    // Electrical issues
    if (
        message.includes("fan") ||
        message.includes("light") ||
        message.includes("electric") ||
        message.includes("switch") ||
        message.includes("wiring")
    ) {
        return {
            category: "Electrical Issue",
            department: "EE",
            priority: "Medium"
        };
    }

    // Civil / infrastructure issues
    if (
        message.includes("wall") ||
        message.includes("building") ||
        message.includes("crack") ||
        message.includes("classroom damage")
    ) {
        return {
            category: "Civil / Infrastructure Issue",
            department: "CE",
            priority: "Medium"
        };
    }

    // Mechanical issues
    if (
        message.includes("machine") ||
        message.includes("mechanical") ||
        message.includes("welding")
    ) {
        return {
            category: "Mechanical / Workshop Issue",
            department: "ME",
            priority: "High"
        };
    }

    // General college facilities
    if (
        message.includes("water") ||
        message.includes("washroom") ||
        message.includes("canteen") ||
        message.includes("garbage") ||
        message.includes("cleaning") ||
        message.includes("drainage")
    ) {
        return {
            category: "Maintenance / Facility Issue",
            department: "ADMIN",
            priority: "High"
        };
    }

    // Default routing
    return {
        category: "General Issue",
        department: "ADMIN",
        priority: "Medium"
    };
};

// ======================================================
// CREATE GRIEVANCE
// ======================================================


const createGrievance = (req, res) => {
    const loggedInUser = req.user;

    if (!loggedInUser) {
        return res.status(401).json({
            message: "User authentication required. Please login first."
        });
    }

    const user_id = loggedInUser.id;

    const {
        title,
        description,
        location,
        priority,
        is_anonymous
    } = req.body;

    if (!title) {
        return res.status(400).json({
            message: "Title is required"
        });
    }

    if (!description) {
        return res.status(400).json({
            message: "Description is required"
        });
    }

    const routingText = `${title} ${description}`;
    const routing = getDepartmentRouting(routingText);

    const allowedPriorities = ["Low", "Medium", "High"];

    let finalPriority =
        priority || routing.priority || "Medium";

    if (!allowedPriorities.includes(finalPriority)) {
        finalPriority = routing.priority || "Medium";
    }

    const anonymousValue =
        is_anonymous === true ||
        is_anonymous === 1 ||
        is_anonymous === "1"
            ? 1
            : 0;

    const sql = `
        INSERT INTO grievances
        (
            user_id,
            title,
            description,
            location,
            category,
            department,
            priority,
            status,
            is_anonymous
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const values = [
        user_id,
        title,
        description,
        location || "",
        routing.category,
        routing.department,
        finalPriority,
        "Pending",
        anonymousValue
    ];

    db.query(sql, values, (err, result) => {
        if (err) {
            console.log("Error creating grievance:", err);

            return res.status(500).json({
                message: "Failed to submit grievance",
                error: err.message
            });
        }

        const grievanceId = result.insertId;

        // Save initial status in grievance history
        const historySql = `
            INSERT INTO grievance_status_history
            (grievance_id, old_status, new_status, changed_by)
            VALUES (?, ?, ?, ?)
        `;

        db.query(
            historySql,
            [grievanceId, null, "Pending", user_id],
            (historyErr) => {
                if (historyErr) {
                    console.log(
                        "Error saving initial grievance history:",
                        historyErr
                    );

                    return res.status(500).json({
                        message:
                            "Grievance was created, but its initial history could not be saved.",
                        grievance_id: grievanceId,
                        error: historyErr.message
                    });
                }

                return res.status(201).json({
                    message: "Grievance submitted successfully",
                    grievance: {
                        id: grievanceId,
                        user_id: user_id,
                        title: title,
                        description: description,
                        location: location || "",
                        category: routing.category,
                        department: routing.department,
                        priority: finalPriority,
                        status: "Pending",
                        is_anonymous: anonymousValue
                    }
                });
            }
        );
    });
};



// ======================================================
// GET USER GRIEVANCES
// ======================================================

const getUserGrievances = (req, res) => {

    const userId =
        req.params.userId;

    const loggedInUser =
        req.user;


    if (!loggedInUser) {

        return res.status(401).json({
            message:
                "User authentication required."
        });

    }


    if (
        Number(loggedInUser.id) !==
        Number(userId)
    ) {

        return res.status(403).json({
            message:
                "Access denied. You can view only your own grievances."
        });

    }


    const sql = `
        SELECT
            id,
            title,
            location,
            category,
            department,
            priority,
            status
        FROM grievances
        WHERE user_id = ?
        ORDER BY id DESC
    `;


    db.query(
        sql,
        [userId],
        (err, results) => {

            if (err) {

                console.log(
                    "Error fetching user grievances:",
                    err
                );

                return res.status(500).json({
                    message:
                        "Failed to fetch grievances",
                    error:
                        err.message
                });

            }


            res.status(200).json({

                message:
                    "User grievances fetched successfully",

                grievances:
                    results

            });

        }
    );

};


// ======================================================
// GET SINGLE GRIEVANCE DETAILS
// ======================================================

const getGrievanceById = (req, res) => {
    const grievanceId = req.params.id;
    const loggedInUser = req.user;

    if (!loggedInUser) {
        return res.status(401).json({
            message: "User authentication required."
        });
    }

    const sql = `
        SELECT
            id,
            user_id,
            title,
            description,
            location,
            category,
            department,
            priority,
            status,
            is_anonymous,
            admin_response,
            created_at,
            updated_at
        FROM grievances
        WHERE id = ?
    `;

    db.query(sql, [grievanceId], (err, results) => {
        if (err) {
            console.log("Error fetching grievance details:", err);

            return res.status(500).json({
                message: "Failed to fetch grievance details",
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Grievance not found."
            });
        }

        const grievance = results[0];

        // Student can view only their own grievance
        if (
            loggedInUser.role === "student" &&
            Number(loggedInUser.id) !== Number(grievance.user_id)
        ) {
            return res.status(403).json({
                message:
                    "Access denied. You can view only your own grievance."
            });
        }

        // HOD can view only their department grievances
        if (loggedInUser.role === "hod") {
            let hodDepartment = loggedInUser.department;

            if (
                hodDepartment === "CM" ||
                hodDepartment === "IT"
            ) {
                hodDepartment = "CM/IT";
            }

            if (hodDepartment !== grievance.department) {
                return res.status(403).json({
                    message:
                        "Access denied. You can view only your department grievances."
                });
            }
        }

        // Hide user_id for anonymous grievances
        const safeGrievance =
            Number(grievance.is_anonymous) === 1
                ? (({ user_id, ...rest }) => rest)(grievance)
                : grievance;

        return res.status(200).json({
            message: "Grievance details fetched successfully",
            grievance: safeGrievance
        });
    });
};



// ======================================================
// UPDATE GRIEVANCE STATUS + NOTIFICATION
// ======================================================


const updateGrievanceStatus = (req, res) => {
    const grievanceId = req.params.id;
    const { status } = req.body;
    const loggedInUser = req.user;

    if (!loggedInUser) {
        return res.status(401).json({
            message: "User authentication required."
        });
    }

    const allowedStatuses = [
        "Pending",
        "In Progress",
        "Resolved",
        "Rejected"
    ];

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            message:
                "Invalid status. Allowed values are Pending, In Progress, Resolved, Rejected"
        });
    }

    const selectSql = `
        SELECT id, user_id, department, status
        FROM grievances
        WHERE id = ?
    `;

    db.query(selectSql, [grievanceId], (err, results) => {
        if (err) {
            console.log("Error finding grievance:", err);

            return res.status(500).json({
                message: "Failed to find grievance",
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Grievance not found"
            });
        }

        const grievance = results[0];
        const grievanceDepartment = grievance.department;

        // Only Principal or the responsible department HOD can update status
        if (loggedInUser.role === "hod") {
            let hodDepartment = loggedInUser.department;

            if (hodDepartment === "CM" || hodDepartment === "IT") {
                hodDepartment = "CM/IT";
            }

            if (hodDepartment !== grievanceDepartment) {
                return res.status(403).json({
                    message:
                        "Access denied. You can update only your department grievances."
                });
            }
        } else if (loggedInUser.role !== "principal") {
            return res.status(403).json({
                message:
                    "Access denied. Only HOD or Principal can update grievance status."
            });
        }

        const oldStatus = grievance.status;

        // Avoid creating duplicate history and notifications for unchanged status
        if (oldStatus === status) {
            return res.status(200).json({
                message: "Grievance already has this status.",
                grievance_id: grievanceId,
                status: status
            });
        }

        const updateSql = `
            UPDATE grievances
            SET status = ?
            WHERE id = ?
        `;

        db.query(
            updateSql,
            [status, grievanceId],
            (updateErr, updateResult) => {
                if (updateErr) {
                    console.log("Error updating grievance status:", updateErr);

                    return res.status(500).json({
                        message: "Failed to update grievance status",
                        error: updateErr.message
                    });
                }

                if (updateResult.affectedRows === 0) {
                    return res.status(404).json({
                        message: "Grievance not found"
                    });
                }

                // Save the status change in the timeline
                const historySql = `
                    INSERT INTO grievance_status_history
                    (grievance_id, old_status, new_status, changed_by)
                    VALUES (?, ?, ?, ?)
                `;

                db.query(
                    historySql,
                    [
                        grievanceId,
                        oldStatus,
                        status,
                        loggedInUser.id
                    ],
                    (historyErr) => {
                        if (historyErr) {
                            console.log(
                                "Error saving grievance status history:",
                                historyErr
                            );

                            return res.status(500).json({
                                message:
                                    "Status updated, but history could not be saved.",
                                grievance_id: grievanceId,
                                status: status,
                                error: historyErr.message
                            });
                        }

                        // Create the existing student notification
                        const notificationMessage =
                            `Your grievance #${grievanceId} status has been updated to ${status}.`;

                        const notificationSql = `
                            INSERT INTO notifications
                            (user_id, grievance_id, message)
                            VALUES (?, ?, ?)
                        `;

                        db.query(
                            notificationSql,
                            [
                                grievance.user_id,
                                grievanceId,
                                notificationMessage
                            ],
                            (notificationErr) => {
                                if (notificationErr) {
                                    console.log(
                                        "Error creating notification:",
                                        notificationErr
                                    );

                                    return res.status(500).json({
                                        message:
                                            "Status and history updated, but notification could not be created.",
                                        grievance_id: grievanceId,
                                        status: status,
                                        error: notificationErr.message
                                    });
                                }

                                return res.status(200).json({
                                    message:
                                        "Grievance status updated successfully",
                                    grievance_id: grievanceId,
                                    old_status: oldStatus,
                                    status: status,
                                    notification: notificationMessage
                                });
                            }
                        );
                    }
                );
            }
        );
    });
};



// ======================================================
// GET ALL GRIEVANCES
// ======================================================

const getAllGrievances = (req, res) => {

    const sql = `
        SELECT
            id,
            user_id,
            title,
            description,
            location,
            category,
            department,
            priority,
            status,
            is_anonymous,
            admin_response
        FROM grievances
        ORDER BY id DESC
    `;

    db.query(sql, (err, results) => {

        if (err) {
            console.log(
                "Error fetching all grievances:",
                err
            );

            return res.status(500).json({
                message: "Failed to fetch grievances",
                error: err.message
            });
        }

        // Hide user_id for anonymous grievances
        const safeResults = results.map((grievance) => {

            if (Number(grievance.is_anonymous) === 1) {
                const { user_id, ...safeGrievance } = grievance;
                return safeGrievance;
            }

            return grievance;
        });

        return res.status(200).json({
            message: "All grievances fetched successfully",
            grievances: safeResults
        });

    });

};




// ======================================================
// GET DEPARTMENT-WISE GRIEVANCES
// ======================================================

 // ======================================================
// EXPORT CONTROLLER FUNCTIONS
// ======================================================

const getGrievanceTimeline = (req, res) => {

    const grievanceId = req.params.id;
    const loggedInUser = req.user;

    if (!loggedInUser) {
        return res.status(401).json({
            message: "User authentication required."
        });
    }

    const grievanceSql = `
        SELECT id, user_id, department, is_anonymous
        FROM grievances
        WHERE id = ?
    `;

    db.query(grievanceSql, [grievanceId], (err, results) => {

        if (err) {
            console.log("Error finding grievance for timeline:", err);

            return res.status(500).json({
                message: "Failed to find grievance",
                error: err.message
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Grievance not found"
            });
        }

        const grievance = results[0];

        // Students can view only their own grievance timeline
        if (loggedInUser.role === "student") {

            if (Number(loggedInUser.id) !== Number(grievance.user_id)) {

                return res.status(403).json({
                    message: "Access denied. You can view only your own grievance timeline."
                });

            }

        } else if (loggedInUser.role === "hod") {

            let hodDepartment = loggedInUser.department;

            if (
                hodDepartment === "CM" ||
                hodDepartment === "IT"
            ) {
                hodDepartment = "CM/IT";
            }

            if (hodDepartment !== grievance.department) {

                return res.status(403).json({
                    message: "Access denied. You can view only your department grievance timelines."
                });

            }

        } else if (loggedInUser.role !== "principal") {

            return res.status(403).json({
                message: "Access denied."
            });

        }

        const historySql = `
            SELECT
                h.old_status,
                h.new_status,
                h.changed_by,
                h.changed_at,
                u.name AS changed_by_name,
                u.role AS changed_by_role
            FROM grievance_status_history h
            LEFT JOIN users u ON h.changed_by = u.id
            WHERE h.grievance_id = ?
            ORDER BY h.changed_at ASC, h.id ASC
        `;

        db.query(historySql, [grievanceId], (historyErr, historyResults) => {

            if (historyErr) {

                console.log("Error fetching grievance timeline:", historyErr);

                return res.status(500).json({
                    message: "Failed to fetch grievance timeline",
                    error: historyErr.message
                });

            }

            return res.status(200).json({

                message: "Grievance timeline fetched successfully",

                grievance: {
                    id: grievance.id,
                    is_anonymous: Boolean(grievance.is_anonymous)
                },

                grievance_id: grievanceId,

                timeline: historyResults

            });

        });

    });

};



// ======================================================
// ESCALATE GRIEVANCE TO PRINCIPAL
// ======================================================

const escalateGrievance = (req, res) => {

    const grievanceId = req.params.id;
    const loggedInUser = req.user;
    const reason = String(req.body.reason || "").trim();

    // Only logged-in students can escalate
    if (!loggedInUser || loggedInUser.role !== "student") {
        return res.status(403).json({
            message: "Only students can escalate grievances."
        });
    }

    // Find the grievance
    const grievanceSql = `
        SELECT id, user_id, status
        FROM grievances
        WHERE id = ?
    `;

    db.query(grievanceSql, [grievanceId], (err, results) => {

        if (err) {
            console.log("Error finding grievance:", err);

            return res.status(500).json({
                message: "Failed to find grievance."
            });
        }

        if (results.length === 0) {
            return res.status(404).json({
                message: "Grievance not found."
            });
        }

        const grievance = results[0];

        // Student can escalate only their own grievance
        if (Number(grievance.user_id) !== Number(loggedInUser.id)) {
            return res.status(403).json({
                message: "You can escalate only your own grievance."
            });
        }

        // Resolved or Rejected grievances cannot be escalated
        if (
            grievance.status === "Resolved" ||
            grievance.status === "Rejected"
        ) {
            return res.status(400).json({
                message: "Resolved or Rejected grievances cannot be escalated."
            });
        }

        // Check whether this grievance was already escalated
        const checkSql = `
            SELECT id
            FROM grievance_escalations
            WHERE grievance_id = ?
            LIMIT 1
        `;

        db.query(checkSql, [grievanceId], (checkErr, existing) => {

            if (checkErr) {
                console.log("Error checking escalation:", checkErr);

                return res.status(500).json({
                    message: "Failed to check existing escalation."
                });
            }

            if (existing.length > 0) {
                return res.status(400).json({
                    message: "This grievance has already been escalated."
                });
            }

            // Find Principal automatically
            const principalSql = `
                SELECT id
                FROM users
                WHERE role = 'principal'
                ORDER BY id ASC
                LIMIT 1
            `;

            db.query(principalSql, (principalErr, principals) => {

                if (principalErr) {
                    console.log("Error finding Principal:", principalErr);

                    return res.status(500).json({
                        message: "Failed to find Principal."
                    });
                }

                if (principals.length === 0) {
                    return res.status(404).json({
                        message: "Principal account not found."
                    });
                }

                const principalId = principals[0].id;

                // Save escalation record
                const insertSql = `
                    INSERT INTO grievance_escalations
                    (grievance_id, escalated_by, escalated_to, reason)
                    VALUES (?, ?, ?, ?)
                `;

                db.query(
                    insertSql,
                    [
                        grievanceId,
                        loggedInUser.id,
                        principalId,
                        reason || null
                    ],
                    (insertErr, insertResult) => {

                        if (insertErr) {
                            console.log("Error saving escalation:", insertErr);

                            return res.status(500).json({
                                message: "Failed to save escalation."
                            });
                        }

                        // Notify Principal
                        const notificationMessage =
                            `Grievance #${grievanceId} has been escalated to you by a student.`;

                        const notificationSql = `
                            INSERT INTO notifications
                            (user_id, grievance_id, message)
                            VALUES (?, ?, ?)
                        `;

                        db.query(
                            notificationSql,
                            [
                                principalId,
                                grievanceId,
                                notificationMessage
                            ],
                            (notificationErr) => {

                                if (notificationErr) {
                                    console.log(
                                        "Escalation notification error:",
                                        notificationErr
                                    );

                                    return res.status(201).json({
                                        message: "Grievance escalated, but Principal notification could not be created.",
                                        escalation_id: insertResult.insertId,
                                        notification_created: false
                                    });
                                }

                                return res.status(201).json({
                                    message: "Grievance escalated successfully to Principal.",
                                    escalation_id: insertResult.insertId,
                                    grievance_id: grievanceId,
                                    escalated_to: principalId,
                                    notification_created: true
                                });
                            }
                        );
                    }
                );
            });
        });
    });
};



module.exports = {
    createGrievance,
    getUserGrievances,
    getGrievanceById,
    updateGrievanceStatus,
    getAllGrievances,
    getDepartmentGrievances,
    getGrievanceTimeline,
    escalateGrievance
};