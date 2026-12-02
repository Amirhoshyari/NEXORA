
"use strict";

/* =================================
   NEXORA - PUSH NOTIFICATION SERVICE
   OPTIONAL MODE
================================= */

const webpush = require("web-push");

const {
    runQuery,
    allQuery
} = require("../config/database");

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT;

const PUSH_ENABLED = Boolean(
    publicKey && privateKey && subject
);

if (PUSH_ENABLED) {
    webpush.setVapidDetails(
        subject,
        publicKey,
        privateKey
    );

    console.log("NEXORA Push Service: Enabled.");
} else {
    console.log(
        "NEXORA Push Service: Disabled (VAPID keys missing)."
    );
}

async function sendToDevice(subscription, payload) {
    if (!PUSH_ENABLED) return false;

    try {
        await webpush.sendNotification(
            {
                endpoint: subscription.endpoint,
                keys: {
                    p256dh: subscription.p256dh,
                    auth: subscription.auth
                }
            },
            JSON.stringify(payload),
            { TTL: 3600 }
        );

        return true;

    } catch (error) {
        console.error(
            "Push delivery error:",
            error.statusCode || error.message
        );

        if ([404, 410].includes(error.statusCode)) {
            await runQuery(
                `DELETE FROM push_subscriptions WHERE endpoint = ?`,
                [subscription.endpoint]
            );
        }

        return false;
    }
}

async function processReminder(reminder) {
    if (!PUSH_ENABLED) {
        return {
            sent: false,
            reason: "Push notifications are disabled."
        };
    }

    const subscriptions = await allQuery(
        `SELECT endpoint, p256dh, auth
         FROM push_subscriptions
         WHERE user_id = ?`,
        [reminder.user_id]
    );

    if (!subscriptions.length) {
        return {
            sent: false,
            reason: "No registered devices."
        };
    }

    const payload = {
        title: reminder.title || "یادآور NEXORA",
        body: reminder.description ||
            "زمان یادآور شما فرا رسیده است.",
        url: "./pages/reminders.html",
        tag: `nexora-reminder-${reminder.id}`,
        reminderId: reminder.id
    };

    let successfulDeliveries = 0;

    for (const subscription of subscriptions) {
        if (await sendToDevice(subscription, payload)) {
            successfulDeliveries++;
        }
    }

    if (successfulDeliveries > 0) {
        await runQuery(
            `UPDATE reminders
             SET notification_sent_at = ?
             WHERE id = ?
               AND user_id = ?
               AND completed = 0
               AND notification_sent_at IS NULL`,
            [
                new Date().toISOString(),
                reminder.id,
                reminder.user_id
            ]
        );

        return {
            sent: true,
            successfulDeliveries
        };
    }

    return {
        sent: false,
        reason: "Delivery failed."
    };
}

let processing = false;

async function processDueReminders() {
    if (!PUSH_ENABLED || processing) return;

    processing = true;

    try {
        const now = new Date().toISOString();

        const reminders = await allQuery(
            `SELECT id, user_id, title, description, remind_at
             FROM reminders
             WHERE completed = 0
               AND notification_sent_at IS NULL
               AND remind_at <= ?
             ORDER BY remind_at ASC`,
            [now]
        );

        for (const reminder of reminders) {
            try {
                await processReminder(reminder);
            } catch (error) {
                console.error(
                    "Reminder processing error:",
                    error
                );
            }
        }

    } catch (error) {
        console.error(
            "NEXORA reminder service error:",
            error
        );

    } finally {
        processing = false;
    }
}

module.exports = {
    sendToDevice,
    processReminder,
    processDueReminders
};
