
"use strict";

/* =================================
   NEXORA - PUSH NOTIFICATION SERVICE
================================= */

require("dotenv").config();

const webpush = require("web-push");

const {
    runQuery,
    allQuery
} = require("../config/database");

/* =================================
   VAPID CONFIGURATION
================================= */

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT;

const pushEnabled = Boolean(
    publicKey &&
    privateKey &&
    subject
);

if (pushEnabled) {
    webpush.setVapidDetails(
        subject,
        publicKey,
        privateKey
    );

    console.log("NEXORA Push Service: Enabled.");

} else {
    console.warn(
        "NEXORA Push Service: Disabled. VAPID keys are not configured."
    );
}

/* =================================
   SEND NOTIFICATION TO ONE DEVICE
================================= */

async function sendToDevice(subscription, payload) {

    if (!pushEnabled) {
        return false;
    }

    const deviceSubscription = {
        endpoint: subscription.endpoint,
        keys: {
            p256dh: subscription.p256dh,
            auth: subscription.auth
        }
    };

    try {
        await webpush.sendNotification(
            deviceSubscription,
            JSON.stringify(payload),
            {
                TTL: 60 * 60
            }
        );

        return true;

    } catch (error) {

        console.error(
            "Push delivery error:",
            error.statusCode || error.message
        );

        if (
            error.statusCode === 404 ||
            error.statusCode === 410
        ) {
            try {
                await runQuery(
                    `DELETE FROM push_subscriptions
                     WHERE endpoint = ?`,
                    [subscription.endpoint]
                );

                console.log(
                    "Expired push subscription removed."
                );

            } catch (deleteError) {
                console.error(
                    "Subscription cleanup error:",
                    deleteError
                );
            }
        }

        return false;
    }
}

/* =================================
   PROCESS ONE REMINDER
================================= */

async function processReminder(reminder) {

    if (!pushEnabled) {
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

    if (!subscriptions || !subscriptions.length) {
        return {
            sent: false,
            reason: "No registered devices."
        };
    }

    const payload = {
        title: reminder.title || "یادآور NEXORA",

        body: reminder.description ||
            "زمان یادآور شما فرا رسیده است.",

        url: "/pages/reminders.html",

        tag: `nexora-reminder-${reminder.id}`,

        reminderId: reminder.id
    };

    let successfulDeliveries = 0;

    for (const subscription of subscriptions) {

        const delivered = await sendToDevice(
            subscription,
            payload
        );

        if (delivered) {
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
        reason: "Delivery failed on all registered devices."
    };
}

/* =================================
   PROCESS ALL DUE REMINDERS
================================= */

let processing = false;

async function processDueReminders() {

    if (!pushEnabled || processing) {
        return;
    }

    processing = true;

    try {

        const now = new Date().toISOString();

        const reminders = await allQuery(
            `SELECT
                id,
                user_id,
                title,
                description,
                remind_at
             FROM reminders
             WHERE completed = 0
               AND notification_sent_at IS NULL
               AND remind_at <= ?
             ORDER BY remind_at ASC`,
            [now]
        );

        if (!reminders || !reminders.length) {
            return;
        }

        console.log(
            `NEXORA: Found ${reminders.length} due reminder(s).`
        );

        for (const reminder of reminders) {

            try {

                const result = await processReminder(reminder);

                if (result.sent) {

                    console.log(
                        `Reminder ${reminder.id} notification sent to ` +
                        `${result.successfulDeliveries} device(s).`
                    );

                } else {

                    console.log(
                        `Reminder ${reminder.id} was not sent:`,
                        result.reason
                    );
                }

            } catch (error) {

                console.error(
                    `Reminder ${reminder.id} processing error:`,
                    error
                );
            }
        }

    } catch (error) {

        console.error(
            "NEXORA reminder notification service error:",
            error
        );

    } finally {

        processing = false;
    }
}

/* =================================
   EXPORTS
================================= */

module.exports = {
    sendToDevice,
    processReminder,
    processDueReminders,
    pushEnabled
};
