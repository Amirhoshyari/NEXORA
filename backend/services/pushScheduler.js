
"use strict";

/* =================================
   NEXORA - PUSH NOTIFICATION SCHEDULER
================================= */

/* =================================
   IMPORT PUSH SERVICE
================================= */

const {
    processDueReminders
} = require("./pushNotificationService");

/* =================================
   SCHEDULER CONFIGURATION
================================= */

const CHECK_INTERVAL = 30 * 1000;

let schedulerTimer = null;
let isRunning = false;
let isStopping = false;

/* =================================
   RUN SCHEDULER
================================= */

async function runScheduler() {

    if (isRunning || isStopping) {
        return;
    }

    isRunning = true;

    try {

        console.log(
            "NEXORA: Checking due reminders..."
        );

        await processDueReminders();

    } catch (error) {

        console.error(
            "NEXORA Scheduler Error:",
            error
        );

    } finally {

        isRunning = false;

    }
}

/* =================================
   START SCHEDULER
================================= */

function startPushScheduler() {

    if (schedulerTimer) {

        console.log(
            "NEXORA Push Scheduler is already running."
        );

        return;
    }

    isStopping = false;

    console.log(
        "NEXORA Push Scheduler started."
    );

    // بررسی فوری یادآورها هنگام شروع سرور
    runScheduler();

    // بررسی خودکار هر ۳۰ ثانیه
    schedulerTimer = setInterval(() => {

        runScheduler();

    }, CHECK_INTERVAL);

}

/* =================================
   STOP SCHEDULER
================================= */

function stopPushScheduler() {

    isStopping = true;

    if (schedulerTimer) {

        clearInterval(schedulerTimer);

        schedulerTimer = null;

    }

    console.log(
        "NEXORA Push Scheduler stopped."
    );

}

/* =================================
   EXPORTS
================================= */

module.exports = {
    startPushScheduler,
    stopPushScheduler,
    runScheduler
};
