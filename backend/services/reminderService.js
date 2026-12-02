
"use strict";

/* =================================
   NEXORA - REMINDER SERVICE
================================= */

const {
    runQuery,
    getQuery,
    allQuery
} = require("../config/database");

/* =================================
   DATE VALIDATION
================================= */

function normalizeReminderDate(value) {
    if (!value) {
        throw new Error("تاریخ یادآور الزامی است.");
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        throw new Error("تاریخ یادآور معتبر نیست.");
    }

    return date.toISOString();
}

/* =================================
   CREATE REMINDER
================================= */

async function createReminder(userId, reminderData = {}) {
    const title = String(reminderData.title || "").trim();
    const description = String(reminderData.description || "").trim();

    if (!title) {
        throw new Error("عنوان یادآور الزامی است.");
    }

    if (title.length > 200) {
        throw new Error("عنوان یادآور نباید بیشتر از ۲۰۰ کاراکتر باشد.");
    }

    const remindAt = normalizeReminderDate(
        reminderData.remindAt || reminderData.remind_at
    );

    const createdAt = new Date().toISOString();

    const result = await runQuery(
        `INSERT INTO reminders
        (
            user_id,
            title,
            description,
            remind_at,
            completed,
            notification_sent_at,
            created_at
        )
        VALUES (?, ?, ?, ?, 0, NULL, ?)`,
        [
            userId,
            title,
            description,
            remindAt,
            createdAt
        ]
    );

    return await getQuery(
        `SELECT *
         FROM reminders
         WHERE id = ? AND user_id = ?`,
        [result.id, userId]
    );
}

/* =================================
   GET REMINDER BY ID
================================= */

async function getReminderById(userId, reminderId) {
    return await getQuery(
        `SELECT *
         FROM reminders
         WHERE id = ? AND user_id = ?`,
        [reminderId, userId]
    );
}

/* =================================
   GET ALL REMINDERS
================================= */

async function getReminders(userId) {
    return await allQuery(
        `SELECT *
         FROM reminders
         WHERE user_id = ?
         ORDER BY remind_at ASC`,
        [userId]
    );
}

/* =================================
   UPDATE REMINDER
================================= */

async function updateReminder(userId, reminderId, data = {}) {
    const reminder = await getReminderById(userId, reminderId);

    if (!reminder) {
        return null;
    }

    const title = data.title !== undefined
        ? String(data.title).trim()
        : reminder.title;

    const description = data.description !== undefined
        ? String(data.description).trim()
        : reminder.description;

    if (!title || title.length > 200) {
        throw new Error("عنوان یادآور معتبر نیست.");
    }

    const requestedDate =
        data.remindAt !== undefined
            ? data.remindAt
            : data.remind_at !== undefined
                ? data.remind_at
                : reminder.remind_at;

    const remindAt = normalizeReminderDate(requestedDate);

    let completed = Number(reminder.completed) === 1 ? 1 : 0;

    if (data.completed !== undefined) {
        if (
            typeof data.completed !== "boolean" &&
            data.completed !== 0 &&
            data.completed !== 1
        ) {
            throw new Error("وضعیت یادآور معتبر نیست.");
        }

        completed = data.completed === true || data.completed === 1
            ? 1
            : 0;
    }

    /*
       اگر زمان یادآور تغییر کرده باشد،
       وضعیت ارسال قبلی پاک می‌شود تا
       در زمان جدید امکان ارسال اعلان وجود داشته باشد.
    */

    const scheduleChanged = remindAt !== reminder.remind_at;

    const notificationSentAt = scheduleChanged
        ? null
        : reminder.notification_sent_at;

    await runQuery(
        `UPDATE reminders
         SET
            title = ?,
            description = ?,
            remind_at = ?,
            completed = ?,
            notification_sent_at = ?
         WHERE id = ? AND user_id = ?`,
        [
            title,
            description,
            remindAt,
            completed,
            notificationSentAt,
            reminderId,
            userId
        ]
    );

    return await getReminderById(userId, reminderId);
}

/* =================================
   DELETE REMINDER
================================= */

async function deleteReminder(userId, reminderId) {
    const result = await runQuery(
        `DELETE FROM reminders
         WHERE id = ? AND user_id = ?`,
        [reminderId, userId]
    );

    return result && result.changes > 0;
}

/* =================================
   EXPORT
================================= */

module.exports = {
    createReminder,
    getReminderById,
    getReminders,
    updateReminder,
    deleteReminder
};
