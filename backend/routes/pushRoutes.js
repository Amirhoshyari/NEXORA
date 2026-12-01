
"use strict";

/* =================================
   NEXORA - PUSH NOTIFICATION ROUTES
================================= */

const express = require("express");
const webpush = require("web-push");

const authMiddleware = require("../middleware/authMiddleware");

const {
    runQuery
} = require("../config/database");

const router = express.Router();

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT;

if (!publicKey || !privateKey || !subject) {
    console.error("NEXORA: VAPID configuration is incomplete.");
} else {
    webpush.setVapidDetails(
        subject,
        publicKey,
        privateKey
    );
}

/* =================================
   GET PUBLIC VAPID KEY
================================= */

router.get("/public-key", authMiddleware, (req, res) => {
    if (!publicKey) {
        return res.status(503).json({
            message: "تنظیمات اعلان هنوز کامل نشده است."
        });
    }

    return res.json({
        publicKey
    });
});

/* =================================
   SAVE DEVICE SUBSCRIPTION
================================= */

router.post("/subscribe", authMiddleware, async (req, res) => {
    try {
        if (!publicKey || !privateKey || !subject) {
            return res.status(503).json({
                message: "سرویس اعلان آماده نیست."
            });
        }

        const subscription = req.body;

        if (
            !subscription ||
            typeof subscription.endpoint !== "string" ||
            !subscription.endpoint.startsWith("https://") ||
            !subscription.keys ||
            typeof subscription.keys.p256dh !== "string" ||
            typeof subscription.keys.auth !== "string"
        ) {
            return res.status(400).json({
                message: "اطلاعات اشتراک دستگاه معتبر نیست."
            });
        }

        const {
            endpoint,
            keys,
            expirationTime
        } = subscription;

        await runQuery(
            `INSERT INTO push_subscriptions (
                user_id,
                endpoint,
                p256dh,
                auth,
                expiration_time,
                updated_at
            )
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(endpoint) DO UPDATE SET
                user_id = excluded.user_id,
                p256dh = excluded.p256dh,
                auth = excluded.auth,
                expiration_time = excluded.expiration_time,
                updated_at = CURRENT_TIMESTAMP`,
            [
                req.user.id,
                endpoint,
                keys.p256dh,
                keys.auth,
                Number.isFinite(expirationTime)
                    ? expirationTime
                    : null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "اشتراک اعلان دستگاه ثبت شد."
        });

    } catch (error) {
        console.error("Push subscription error:", error);

        return res.status(500).json({
            success: false,
            message: "ثبت اشتراک اعلان انجام نشد."
        });
    }
});

/* =================================
   REMOVE DEVICE SUBSCRIPTION
================================= */

router.delete("/subscribe", authMiddleware, async (req, res) => {
    try {
        const { endpoint } = req.body || {};

        if (
            typeof endpoint !== "string" ||
            !endpoint.startsWith("https://")
        ) {
            return res.status(400).json({
                message: "آدرس اشتراک معتبر نیست."
            });
        }

        await runQuery(
            `DELETE FROM push_subscriptions
             WHERE endpoint = ? AND user_id = ?`,
            [endpoint, req.user.id]
        );

        return res.json({
            success: true,
            message: "اشتراک اعلان حذف شد."
        });

    } catch (error) {
        console.error("Push unsubscribe error:", error);

        return res.status(500).json({
            success: false,
            message: "حذف اشتراک اعلان انجام نشد."
        });
    }
});

module.exports = router;
