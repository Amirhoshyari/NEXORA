
"use strict";

/* =================================
   NEXORA - DATABASE CONNECTION
================================= */

const sqlite3 = require("sqlite3").verbose();
const path = require("path");
const fs = require("fs");

const databaseDirectory = path.join(__dirname, "..", "database");

if (!fs.existsSync(databaseDirectory)) {
    fs.mkdirSync(databaseDirectory, { recursive: true });
}

const databasePath = path.join(databaseDirectory, "nexora.sqlite");

const db = new sqlite3.Database(databasePath, error => {
    if (error) {
        console.error("Database connection error:", error.message);
    } else {
        console.log("NEXORA database connected successfully.");
    }
});

db.run("PRAGMA foreign_keys = ON;");

/* =================================
   QUERY FUNCTIONS
================================= */

function runQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (error) {
            if (error) {
                reject(error);
            } else {
                resolve({
                    id: this.lastID,
                    changes: this.changes
                });
            }
        });
    });
}

function getQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (error, row) => {
            if (error) reject(error);
            else resolve(row || null);
        });
    });
}

function allQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (error, rows) => {
            if (error) reject(error);
            else resolve(rows || []);
        });
    });
}

/* =================================
   DATABASE MIGRATIONS
================================= */

async function migrateDatabase() {

    // Reminder migration

    const reminderColumns = await allQuery(
        "PRAGMA table_info(reminders)"
    );

    const hasNotificationSentAt = reminderColumns.some(
        column => column.name === "notification_sent_at"
    );

    if (!hasNotificationSentAt) {
        await runQuery(`
            ALTER TABLE reminders
            ADD COLUMN notification_sent_at TEXT DEFAULT NULL
        `);

        console.log("Reminder notification migration completed.");
    }

    // Assistant conversation migration

    const assistantColumns = await allQuery(
        "PRAGMA table_info(assistant_messages)"
    );

    const hasConversationId = assistantColumns.some(
        column => column.name === "conversation_id"
    );

    if (!hasConversationId) {
        await runQuery(`
            ALTER TABLE assistant_messages
            ADD COLUMN conversation_id INTEGER
            REFERENCES assistant_conversations(id)
            ON DELETE CASCADE
        `);

        console.log("Assistant conversation column added.");
    }

    // Preserve old messages by moving them
    // into one legacy conversation per user.

    const usersWithOldMessages = await allQuery(`
        SELECT DISTINCT user_id
        FROM assistant_messages
        WHERE conversation_id IS NULL
    `);

    for (const item of usersWithOldMessages) {

        const userId = item.user_id;

        const oldMessages = await getQuery(`
            SELECT
                MIN(created_at) AS firstMessage,
                MAX(created_at) AS lastMessage
            FROM assistant_messages
            WHERE user_id = ?
              AND conversation_id IS NULL
        `, [userId]);

        if (!oldMessages || !oldMessages.firstMessage) {
            continue;
        }

        const conversation = await runQuery(`
            INSERT INTO assistant_conversations
                (user_id, title, created_at, updated_at)
            VALUES (?, ?, ?, ?)
        `, [
            userId,
            "گفتگوی قبلی",
            oldMessages.firstMessage,
            oldMessages.lastMessage || oldMessages.firstMessage
        ]);

        await runQuery(`
            UPDATE assistant_messages
            SET conversation_id = ?
            WHERE user_id = ?
              AND conversation_id IS NULL
        `, [
            conversation.id,
            userId
        ]);

        console.log(
            `Old assistant history migrated for user ${userId}.`
        );
    }

    console.log("Database migrations completed.");
}

/* =================================
   DATABASE TABLES
================================= */

async function initializeDatabase() {
    try {

        /* USERS */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                full_name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        /* TASKS */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        `);

        /* NOTES */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS notes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        `);

        /* REMINDERS */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS reminders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                description TEXT DEFAULT '',
                remind_at TEXT NOT NULL,
                completed INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                notification_sent_at TEXT DEFAULT NULL,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        `);

        /* PUSH SUBSCRIPTIONS */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS push_subscriptions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                endpoint TEXT NOT NULL UNIQUE,
                p256dh TEXT NOT NULL,
                auth TEXT NOT NULL,
                expiration_time INTEGER DEFAULT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        `);

        /* AI ASSISTANT CONVERSATIONS */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS assistant_conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                title TEXT NOT NULL DEFAULT 'چت جدید',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE
            )
        `);

        /* AI ASSISTANT MESSAGES */

        await runQuery(`
            CREATE TABLE IF NOT EXISTS assistant_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                role TEXT NOT NULL
                    CHECK(role IN ('user', 'assistant')),
                content TEXT NOT NULL,
                created_at TEXT NOT NULL,
                conversation_id INTEGER,
                FOREIGN KEY (user_id)
                    REFERENCES users(id)
                    ON DELETE CASCADE,
                FOREIGN KEY (conversation_id)
                    REFERENCES assistant_conversations(id)
                    ON DELETE CASCADE
            )
        `);

        /* =================================
           RUN MIGRATIONS
        ================================= */

        await migrateDatabase();

        /* =================================
           DATABASE INDEXES
        ================================= */

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_tasks_user_id
            ON tasks(user_id)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_notes_user_id
            ON notes(user_id)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_reminders_user_id
            ON reminders(user_id)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_reminders_remind_at
            ON reminders(remind_at)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_reminders_notification
            ON reminders(notification_sent_at, remind_at)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
            ON push_subscriptions(user_id)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_assistant_messages_user_id
            ON assistant_messages(user_id, id)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_assistant_messages_conversation
            ON assistant_messages(conversation_id, id)
        `);

        await runQuery(`
            CREATE INDEX IF NOT EXISTS idx_assistant_conversations_user
            ON assistant_conversations(user_id, updated_at)
        `);

        console.log("NEXORA database tables initialized.");

    } catch (error) {
        console.error("Database initialization error:", error);
        throw error;
    }
}

/* =================================
   USER QUERIES
================================= */

function getUserByEmail(email) {
    return getQuery(
        "SELECT * FROM users WHERE email = ?",
        [email]
    );
}

/* =================================
   CLOSE DATABASE
================================= */

function closeDatabase() {
    return new Promise((resolve, reject) => {
        db.close(error => {
            if (error) reject(error);
            else resolve();
        });
    });
}

/* =================================
   EXPORTS
================================= */

module.exports = {
    db,
    runQuery,
    getQuery,
    allQuery,
    initializeDatabase,
    getUserByEmail,
    closeDatabase
};
