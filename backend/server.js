"use strict";

/* =================================
   NEXORA - MAIN BACKEND SERVER
================================= */

require("dotenv").config();

const express = require("express");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const {
    initializeDatabase,
    runQuery,
    getQuery,
    allQuery,
    getUserByEmail
} = require("./config/database");

const authMiddleware = require("./middleware/authMiddleware");

const pushRoutes = require("./routes/pushRoutes");

const {
    startPushScheduler,
    stopPushScheduler
} = require("./services/pushScheduler");

const {
    createReminder,
    getReminders,
    updateReminder,
    deleteReminder
} = require("./services/reminderService");

const {
    generateAssistantReply
} = require("./services/aiService");

/* =================================
   APP CONFIGURATION
================================= */

const app = express();

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    console.error("JWT_SECRET is missing in .env file.");
    process.exit(1);
}

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.use("/api/push", pushRoutes);

/* =================================
   HELPERS
================================= */

function isValidId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0;
}

function getDateNow() {
    return new Date().toISOString();
}

/* =================================
   HEALTH CHECK
================================= */

app.get("/", (req, res) => {
    res.json({
        app: "NEXORA",
        status: "online",
        message: "NEXORA Backend is running."
    });
});

app.get("/api/status", (req, res) => {
    res.json({
        status: "online",
        database: "connected"
    });
});

/* =================================
   USER REGISTER
================================= */

app.post("/api/register", async (req, res) => {
    try {
        const { fullName, email, password } = req.body || {};

        if (
            typeof fullName !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "لطفاً تمام اطلاعات را وارد کن."
            });
        }

        const cleanName = fullName.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName || cleanName.length > 100) {
            return res.status(400).json({
                message: "نام کامل معتبر نیست."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return res.status(400).json({
                message: "فرمت ایمیل صحیح نیست."
            });
        }

        if (password.length < 8 || password.length > 128) {
            return res.status(400).json({
                message: "رمز عبور باید بین ۸ تا ۱۲۸ کاراکتر باشد."
            });
        }

        const existingUser = await getUserByEmail(cleanEmail);

        if (existingUser) {
            return res.status(409).json({
                message: "این ایمیل قبلاً ثبت شده است."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);

        const result = await runQuery(
            `INSERT INTO users (full_name, email, password_hash)
             VALUES (?, ?, ?)`,
            [cleanName, cleanEmail, passwordHash]
        );

        const user = {
            id: result.id,
            fullName: cleanName,
            email: cleanEmail
        };

        const token = jwt.sign(
            { id: user.id, email: user.email },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.status(201).json({
            message: "ثبت‌نام با موفقیت انجام شد.",
            token,
            user
        });

    } catch (error) {
        console.error("Register error:", error);

        return res.status(500).json({
            message: "خطایی در ثبت‌نام رخ داد."
        });
    }
});

/* =================================
   USER LOGIN
================================= */

app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body || {};

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "ایمیل و رمز عبور را وارد کن."
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const user = await getUserByEmail(cleanEmail);

        if (!user) {
            return res.status(401).json({
                message: "ایمیل یا رمز عبور اشتباه است."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "ایمیل یا رمز عبور اشتباه است."
            });
        }

        const token = jwt.sign(
            { id: user.id, email: user.email },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.json({
            message: "ورود با موفقیت انجام شد.",
            token,
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            message: "خطایی در ورود رخ داد."
        });
    }
});

/* =================================
   TASKS API
================================= */

app.get("/api/tasks", authMiddleware, async (req, res) => {
    try {
        const tasks = await allQuery(
            `SELECT id, title, completed, created_at AS createdAt
             FROM tasks
             WHERE user_id = ?
             ORDER BY id DESC`,
            [req.user.id]
        );

        return res.json({ tasks });

    } catch (error) {
        console.error("Get tasks error:", error);

        return res.status(500).json({
            message: "دریافت وظایف انجام نشد."
        });
    }
});

app.post("/api/tasks", authMiddleware, async (req, res) => {
    try {
        const { title } = req.body || {};

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 500
        ) {
            return res.status(400).json({
                message: "عنوان وظیفه معتبر نیست."
            });
        }

        const createdAt = getDateNow();

        const result = await runQuery(
            `INSERT INTO tasks (user_id, title, completed, created_at)
             VALUES (?, ?, 0, ?)`,
            [req.user.id, title.trim(), createdAt]
        );

        const task = await getQuery(
            `SELECT id, title, completed, created_at AS createdAt
             FROM tasks
             WHERE id = ? AND user_id = ?`,
            [result.id, req.user.id]
        );

        return res.status(201).json({ task });

    } catch (error) {
        console.error("Create task error:", error);

        return res.status(500).json({
            message: "ثبت وظیفه انجام نشد."
        });
    }
});

app.patch("/api/tasks/:id", authMiddleware, async (req, res) => {
    try {
        const taskId = Number(req.params.id);
        const { completed } = req.body || {};

        if (
            !Number.isInteger(taskId) ||
            taskId <= 0 ||
            typeof completed !== "boolean"
        ) {
            return res.status(400).json({
                message: "اطلاعات وظیفه معتبر نیست."
            });
        }

        const result = await runQuery(
            `UPDATE tasks
             SET completed = ?
             WHERE id = ? AND user_id = ?`,
            [completed ? 1 : 0, taskId, req.user.id]
        );

        if (!result.changes) {
            return res.status(404).json({
                message: "وظیفه پیدا نشد."
            });
        }

        const task = await getQuery(
            `SELECT id, title, completed, created_at AS createdAt
             FROM tasks
             WHERE id = ? AND user_id = ?`,
            [taskId, req.user.id]
        );

        return res.json({ task });

    } catch (error) {
        console.error("Update task error:", error);

        return res.status(500).json({
            message: "ویرایش وظیفه انجام نشد."
        });
    }
});

app.delete("/api/tasks/:id", authMiddleware, async (req, res) => {
    try {
        const taskId = Number(req.params.id);

        if (!isValidId(taskId)) {
            return res.status(400).json({
                message: "شناسه وظیفه معتبر نیست."
            });
        }

        const result = await runQuery(
            "DELETE FROM tasks WHERE id = ? AND user_id = ?",
            [taskId, req.user.id]
        );

        if (!result.changes) {
            return res.status(404).json({
                message: "وظیفه پیدا نشد."
            });
        }

        return res.json({
            message: "وظیفه حذف شد."
        });

    } catch (error) {
        console.error("Delete task error:", error);

        return res.status(500).json({
            message: "حذف وظیفه انجام نشد."
        });
    }
});

/* =================================
   NOTES API
================================= */

app.get("/api/notes", authMiddleware, async (req, res) => {
    try {
        const notes = await allQuery(
            `SELECT id, content, created_at AS createdAt
             FROM notes
             WHERE user_id = ?
             ORDER BY id DESC`,
            [req.user.id]
        );

        return res.json({ notes });

    } catch (error) {
        console.error("Get notes error:", error);

        return res.status(500).json({
            message: "دریافت یادداشت‌ها انجام نشد."
        });
    }
});

app.post("/api/notes", authMiddleware, async (req, res) => {
    try {
        const { content } = req.body || {};

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.trim().length > 10000
        ) {
            return res.status(400).json({
                message: "متن یادداشت معتبر نیست."
            });
        }

        const createdAt = getDateNow();

        const result = await runQuery(
            `INSERT INTO notes (user_id, content, created_at)
             VALUES (?, ?, ?)`,
            [req.user.id, content.trim(), createdAt]
        );

        const note = await getQuery(
            `SELECT id, content, created_at AS createdAt
             FROM notes
             WHERE id = ? AND user_id = ?`,
            [result.id, req.user.id]
        );

        return res.status(201).json({ note });

    } catch (error) {
        console.error("Create note error:", error);

        return res.status(500).json({
            message: "ذخیره یادداشت انجام نشد."
        });
    }
});

app.delete("/api/notes/:id", authMiddleware, async (req, res) => {
    try {
        const noteId = Number(req.params.id);

        if (!isValidId(noteId)) {
            return res.status(400).json({
                message: "شناسه یادداشت معتبر نیست."
            });
        }

        const result = await runQuery(
            "DELETE FROM notes WHERE id = ? AND user_id = ?",
            [noteId, req.user.id]
        );

        if (!result.changes) {
            return res.status(404).json({
                message: "یادداشت پیدا نشد."
            });
        }

        return res.json({
            message: "یادداشت حذف شد."
        });

    } catch (error) {
        console.error("Delete note error:", error);

        return res.status(500).json({
            message: "حذف یادداشت انجام نشد."
        });
    }
});

/* =================================
   REMINDERS API
================================= */

app.get("/api/reminders", authMiddleware, async (req, res) => {
    try {
        const reminders = await getReminders(req.user.id);

        return res.json({ reminders });

    } catch (error) {
        console.error("Get reminders error:", error);

        return res.status(500).json({
            message: "دریافت یادآورها انجام نشد."
        });
    }
});

app.post("/api/reminders", authMiddleware, async (req, res) => {
    try {
        const { title, description, remindAt } = req.body || {};

        const reminder = await createReminder(req.user.id, {
            title,
            description:
                typeof description === "string" ? description : "",
            remindAt
        });

        return res.status(201).json({
            message: "یادآور با موفقیت ثبت شد.",
            reminder
        });

    } catch (error) {
        console.error("Create reminder error:", error);

        return res.status(400).json({
            message: error.message || "ثبت یادآور انجام نشد."
        });
    }
});

app.patch("/api/reminders/:id", authMiddleware, async (req, res) => {
    try {
        const reminderId = Number(req.params.id);

        if (!isValidId(reminderId)) {
            return res.status(400).json({
                message: "شناسه یادآور معتبر نیست."
            });
        }

        const reminder = await updateReminder(
            req.user.id,
            reminderId,
            req.body
        );

        if (!reminder) {
            return res.status(404).json({
                message: "یادآور پیدا نشد."
            });
        }

        return res.json({
            message: "یادآور ویرایش شد.",
            reminder
        });

    } catch (error) {
        console.error("Update reminder error:", error);

        return res.status(400).json({
            message: error.message || "ویرایش یادآور انجام نشد."
        });
    }
});

app.delete("/api/reminders/:id", authMiddleware, async (req, res) => {
    try {
        const reminderId = Number(req.params.id);

        if (!isValidId(reminderId)) {
            return res.status(400).json({
                message: "شناسه یادآور معتبر نیست."
            });
        }

        const deleted = await deleteReminder(
            req.user.id,
            reminderId
        );

        if (!deleted) {
            return res.status(404).json({
                message: "یادآور پیدا نشد."
            });
        }

        return res.json({
            message: "یادآور حذف شد."
        });

    } catch (error) {
        console.error("Delete reminder error:", error);

        return res.status(500).json({
            message: "حذف یادآور انجام نشد."
        });
    }
});

/* =================================
   AI ASSISTANT - LIST CONVERSATIONS
================================= */

app.get(
    "/api/assistant/conversations",
    authMiddleware,
    async (req, res) => {
        try {
            const conversations = await allQuery(
                `SELECT
                    c.id,
                    c.title,
                    c.created_at AS createdAt,
                    c.updated_at AS updatedAt,
                    (
                        SELECT content
                        FROM assistant_messages
                        WHERE conversation_id = c.id
                          AND user_id = c.user_id
                        ORDER BY id DESC
                        LIMIT 1
                    ) AS lastMessage
                 FROM assistant_conversations c
                 WHERE c.user_id = ?
                 ORDER BY c.updated_at DESC, c.id DESC`,
                [req.user.id]
            );

            return res.json({
                success: true,
                conversations
            });

        } catch (error) {
            console.error("List conversations error:", error);

            return res.status(500).json({
                success: false,
                message: "دریافت فهرست گفتگوها انجام نشد."
            });
        }
    }
);

/* =================================
   AI ASSISTANT - CREATE CONVERSATION
================================= */

app.post(
    "/api/assistant/conversations",
    authMiddleware,
    async (req, res) => {
        try {
            const now = getDateNow();

            const result = await runQuery(
                `INSERT INTO assistant_conversations
                    (user_id, title, created_at, updated_at)
                 VALUES (?, ?, ?, ?)`,
                [
                    req.user.id,
                    "چت جدید",
                    now,
                    now
                ]
            );

            const conversation = await getQuery(
                `SELECT
                    id,
                    title,
                    created_at AS createdAt,
                    updated_at AS updatedAt
                 FROM assistant_conversations
                 WHERE id = ? AND user_id = ?`,
                [result.id, req.user.id]
            );

            return res.status(201).json({
                success: true,
                conversation
            });

        } catch (error) {
            console.error("Create conversation error:", error);

            return res.status(500).json({
                success: false,
                message: "ساخت گفتگوی جدید انجام نشد."
            });
        }
    }
);

/* =================================
   AI ASSISTANT - RENAME CONVERSATION
================================= */

app.patch(
    "/api/assistant/conversations/:id",
    authMiddleware,
    async (req, res) => {
        try {
            const conversationId = Number(req.params.id);
            const { title } = req.body || {};

            if (!isValidId(conversationId)) {
                return res.status(400).json({
                    success: false,
                    message: "شناسه گفتگو معتبر نیست."
                });
            }

            if (
                typeof title !== "string" ||
                !title.trim() ||
                title.trim().length > 100
            ) {
                return res.status(400).json({
                    success: false,
                    message: "عنوان گفتگو باید بین ۱ تا ۱۰۰ کاراکتر باشد."
                });
            }

            const result = await runQuery(
                `UPDATE assistant_conversations
                 SET title = ?, updated_at = ?
                 WHERE id = ? AND user_id = ?`,
                [
                    title.trim(),
                    getDateNow(),
                    conversationId,
                    req.user.id
                ]
            );

            if (!result.changes) {
                return res.status(404).json({
                    success: false,
                    message: "گفتگو پیدا نشد."
                });
            }

            const conversation = await getQuery(
                `SELECT
                    id,
                    title,
                    created_at AS createdAt,
                    updated_at AS updatedAt
                 FROM assistant_conversations
                 WHERE id = ? AND user_id = ?`,
                [conversationId, req.user.id]
            );

            return res.json({
                success: true,
                conversation
            });

        } catch (error) {
            console.error("Rename conversation error:", error);

            return res.status(500).json({
                success: false,
                message: "تغییر نام گفتگو انجام نشد."
            });
        }
    }
);

/* =================================
   AI ASSISTANT - DELETE CONVERSATION
================================= */

app.delete(
    "/api/assistant/conversations/:id",
    authMiddleware,
    async (req, res) => {
        try {
            const conversationId = Number(req.params.id);

            if (!isValidId(conversationId)) {
                return res.status(400).json({
                    success: false,
                    message: "شناسه گفتگو معتبر نیست."
                });
            }

            const result = await runQuery(
                `DELETE FROM assistant_conversations
                 WHERE id = ? AND user_id = ?`,
                [conversationId, req.user.id]
            );

            if (!result.changes) {
                return res.status(404).json({
                    success: false,
                    message: "گفتگو پیدا نشد."
                });
            }

            return res.json({
                success: true,
                message: "گفتگو حذف شد."
            });

        } catch (error) {
            console.error("Delete conversation error:", error);

            return res.status(500).json({
                success: false,
                message: "حذف گفتگو انجام نشد."
            });
        }
    }
);

/* =================================
   AI ASSISTANT - LOAD ONE CONVERSATION
================================= */

app.get(
    "/api/assistant/conversations/:id/messages",
    authMiddleware,
    async (req, res) => {
        try {
            const conversationId = Number(req.params.id);

            if (!isValidId(conversationId)) {
                return res.status(400).json({
                    success: false,
                    message: "شناسه گفتگو معتبر نیست."
                });
            }

            const conversation = await getQuery(
                `SELECT id, title
                 FROM assistant_conversations
                 WHERE id = ? AND user_id = ?`,
                [conversationId, req.user.id]
            );

            if (!conversation) {
                return res.status(404).json({
                    success: false,
                    message: "گفتگو پیدا نشد."
                });
            }

            const messages = await allQuery(
                `SELECT
                    id,
                    role,
                    content,
                    created_at AS createdAt
                 FROM assistant_messages
                 WHERE conversation_id = ?
                   AND user_id = ?
                 ORDER BY id ASC`,
                [conversationId, req.user.id]
            );

            return res.json({
                success: true,
                conversation,
                messages
            });

        } catch (error) {
            console.error("Load conversation messages error:", error);

            return res.status(500).json({
                success: false,
                message: "دریافت پیام‌های گفتگو انجام نشد."
            });
        }
    }
);

/* =================================
   AI ASSISTANT - LEGACY HISTORY
================================= */

app.get(
    "/api/assistant/history",
    authMiddleware,
    async (req, res) => {
        try {
            const conversationId = Number(req.query.conversationId);

            if (isValidId(conversationId)) {
                const conversation = await getQuery(
                    `SELECT id
                     FROM assistant_conversations
                     WHERE id = ? AND user_id = ?`,
                    [conversationId, req.user.id]
                );

                if (!conversation) {
                    return res.status(404).json({
                        success: false,
                        message: "گفتگو پیدا نشد."
                    });
                }

                const messages = await allQuery(
                    `SELECT
                        id,
                        role,
                        content,
                        created_at AS createdAt
                     FROM assistant_messages
                     WHERE conversation_id = ?
                       AND user_id = ?
                     ORDER BY id ASC`,
                    [conversationId, req.user.id]
                );

                return res.json({
                    success: true,
                    messages
                });
            }

            const messages = await allQuery(
                `SELECT
                    id,
                    role,
                    content,
                    created_at AS createdAt
                 FROM assistant_messages
                 WHERE user_id = ?
                 ORDER BY id DESC
                 LIMIT 100`,
                [req.user.id]
            );

            messages.reverse();

            return res.json({
                success: true,
                messages
            });

        } catch (error) {
            console.error("Assistant history error:", error);

            return res.status(500).json({
                success: false,
                message: "دریافت تاریخچه گفتگو انجام نشد."
            });
        }
    }
);

/* =================================
   AI ASSISTANT - SEND MESSAGE
================================= */

app.post("/api/assistant", authMiddleware, async (req, res) => {
    try {
        const { message } = req.body || {};
        const conversationId = Number(
            req.body && req.body.conversationId
        );

        if (
            typeof message !== "string" ||
            !message.trim() ||
            message.trim().length > 4000
        ) {
            return res.status(400).json({
                success: false,
                message: "متن پیام معتبر نیست."
            });
        }

        if (!isValidId(conversationId)) {
            return res.status(400).json({
                success: false,
                message: "ابتدا یک گفتگوی جدید ایجاد کن."
            });
        }

        const cleanMessage = message.trim();
        const userId = req.user.id;

        const conversation = await getQuery(
            `SELECT id, title
             FROM assistant_conversations
             WHERE id = ? AND user_id = ?`,
            [conversationId, userId]
        );

        if (!conversation) {
            return res.status(404).json({
                success: false,
                message: "گفتگو پیدا نشد."
            });
        }

        const previousMessages = await allQuery(
            `SELECT role, content
             FROM (
                 SELECT id, role, content
                 FROM assistant_messages
                 WHERE user_id = ?
                   AND conversation_id = ?
                 ORDER BY id DESC
                 LIMIT 20
             )
             ORDER BY id ASC`,
            [userId, conversationId]
        );

        const safeHistory = previousMessages.map(item => ({
            role: item.role,
            content: item.content
        }));

        const now = getDateNow();

        await runQuery(
            `INSERT INTO assistant_messages
                (user_id, conversation_id, role, content, created_at)
             VALUES (?, ?, 'user', ?, ?)`,
            [userId, conversationId, cleanMessage, now]
        );

        // اگر اولین پیام گفتگو باشد، عنوان را از متن پیام می‌سازیم.

        if (conversation.title === "چت جدید") {
            const newTitle = cleanMessage.length > 40
                ? cleanMessage.slice(0, 40) + "..."
                : cleanMessage;

            await runQuery(
                `UPDATE assistant_conversations
                 SET title = ?, updated_at = ?
                 WHERE id = ? AND user_id = ?`,
                [newTitle, now, conversationId, userId]
            );
        } else {
            await runQuery(
                `UPDATE assistant_conversations
                 SET updated_at = ?
                 WHERE id = ? AND user_id = ?`,
                [now, conversationId, userId]
            );
        }

        const reply = await generateAssistantReply(
            cleanMessage,
            safeHistory,
            userId
        );

        if (
            typeof reply !== "string" ||
            !reply.trim()
        ) {
            throw new Error("پاسخ هوش مصنوعی معتبر نیست.");
        }

        const cleanReply = reply.trim();

        const replyResult = await runQuery(
            `INSERT INTO assistant_messages
                (user_id, conversation_id, role, content, created_at)
             VALUES (?, ?, 'assistant', ?, ?)`,
            [
                userId,
                conversationId,
                cleanReply,
                getDateNow()
            ]
        );

        await runQuery(
            `UPDATE assistant_conversations
             SET updated_at = ?
             WHERE id = ? AND user_id = ?`,
            [getDateNow(), conversationId, userId]
        );

        return res.status(200).json({
            success: true,
            reply: cleanReply,
            conversationId,
            messageId: replyResult.id
        });

    } catch (error) {
        console.error("Assistant API error:", error);

        return res.status(502).json({
            success: false,
            message:
                error.message ||
                "متأسفانه در ارتباط با دستیار هوشمند مشکلی پیش آمد."
        });
    }
});

/* =================================
   NOT FOUND
================================= */

app.use((req, res) => {
    res.status(404).json({
        message: "مسیر موردنظر پیدا نشد."
    });
});

/* =================================
   START SERVER
================================= */

let server = null;

async function startServer() {
    try {
        await initializeDatabase();

        server = app.listen(PORT, () => {
            console.log("--------------------------------");
            console.log("NEXORA Backend is running!");
            console.log(`Address: http://localhost:${PORT}`);
            console.log("Database: SQLite");
            console.log("Tasks API: Ready");
            console.log("Notes API: Ready");
            console.log("Reminders API: Ready");
            console.log("Push Notifications API: Ready");
            console.log("Assistant API: Ready");
            console.log("Assistant Conversations API: Ready");
            console.log("Assistant History API: Ready");
            console.log("--------------------------------");

            startPushScheduler();
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
}

/* =================================
   GRACEFUL SHUTDOWN
================================= */

function shutdown(signal) {
    console.log(`${signal} received. Shutting down NEXORA...`);

    stopPushScheduler();

    if (server) {
        server.close(() => {
            console.log("NEXORA server closed.");
            process.exit(0);
        });
    } else {
        process.exit(0);
    }
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

/* =================================
   START APPLICATION
================================= */

startServer();