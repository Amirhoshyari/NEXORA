
"use strict";

/* =================================
   NEXORA - DASHBOARD
================================= */

// Production API
const DASHBOARD_API_URL = "https://nexora-api-euod.onrender.com/api";

document.addEventListener("DOMContentLoaded", initializeDashboard);

/* =================================
   INITIALIZATION
================================= */

function initializeDashboard() {
    if (typeof isLoggedIn !== "function" || !isLoggedIn()) {
        window.location.href = "./login.html";
        return;
    }

    showDashboardGreeting();
    showDashboardDate();
    updateDashboardStats();

    window.addEventListener("storage", event => {
        if (event.key === "nexora-language") {
            showDashboardGreeting();
            showDashboardDate();
            updateDashboardStats();
        }
    });

    window.addEventListener("focus", updateDashboardStats);
}

/* =================================
   GREETING
================================= */

function showDashboardGreeting() {
    const greeting = document.querySelector(
        "[data-dashboard-greeting]"
    );

    if (!greeting) return;

    const hour = new Date().getHours();
    const language = getDashboardLanguage();

    if (language === "en") {
        greeting.textContent =
            hour < 12
                ? "Good morning! Welcome to NEXORA."
                : hour < 18
                    ? "Good afternoon! Welcome to NEXORA."
                    : "Good evening! Welcome to NEXORA.";
    } else {
        greeting.textContent =
            hour < 12
                ? "صبح بخیر! به NEXORA خوش آمدی."
                : hour < 18
                    ? "ظهر بخیر! به NEXORA خوش آمدی."
                    : "عصر بخیر! به NEXORA خوش آمدی.";
    }
}

/* =================================
   DATE
================================= */

function showDashboardDate() {
    const dateElement = document.querySelector(
        "[data-dashboard-date]"
    );

    if (!dateElement) return;

    const language = getDashboardLanguage();

    dateElement.textContent = new Intl.DateTimeFormat(
        language === "fa" ? "fa-IR" : "en-US",
        {
            dateStyle: "full",
            calendar: language === "fa" ? "persian" : "gregory"
        }
    ).format(new Date());
}

/* =================================
   LANGUAGE
================================= */

function getDashboardLanguage() {
    try {
        return localStorage.getItem("nexora-language") === "en"
            ? "en"
            : "fa";
    } catch {
        return "fa";
    }
}

function dashboardMessage(fa, en) {
    return getDashboardLanguage() === "en" ? en : fa;
}

/* =================================
   API HEADERS
================================= */

function getDashboardHeaders() {
    const token = localStorage.getItem("nexora-token");

    return {
        "Content-Type": "application/json",
        ...(token ? {
            "Authorization": `Bearer ${token}`
        } : {})
    };
}

/* =================================
   API REQUEST
================================= */

async function dashboardRequest(endpoint) {
    const response = await fetch(
        `${DASHBOARD_API_URL}${endpoint}`,
        {
            method: "GET",
            headers: getDashboardHeaders(),
            cache: "no-store"
        }
    );

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        if (typeof logoutUser === "function") {
            logoutUser();
        } else {
            window.location.href = "./login.html";
        }

        throw new Error("نشست شما منقضی شده است.");
    }

    if (!response.ok) {
        throw new Error(
            data.message || "دریافت اطلاعات داشبورد ناموفق بود."
        );
    }

    return data;
}

/* =================================
   DASHBOARD STATISTICS
================================= */

async function updateDashboardStats() {
    const tasksElement = document.querySelector(
        "[data-dashboard-tasks]"
    );

    const completedElement = document.querySelector(
        "[data-dashboard-completed]"
    );

    const notesElement = document.querySelector(
        "[data-dashboard-notes]"
    );

    try {
        const [tasksData, notesData] = await Promise.all([
            dashboardRequest("/tasks"),
            dashboardRequest("/notes")
        ]);

        const tasks = Array.isArray(tasksData.tasks)
            ? tasksData.tasks
            : [];

        const notes = Array.isArray(notesData.notes)
            ? notesData.notes
            : [];

        const completedTasks = tasks.filter(
            task => Boolean(task.completed)
        ).length;

        if (tasksElement) {
            tasksElement.textContent =
                formatDashboardNumber(tasks.length);
        }

        if (completedElement) {
            completedElement.textContent =
                formatDashboardNumber(completedTasks);
        }

        if (notesElement) {
            notesElement.textContent =
                formatDashboardNumber(notes.length);
        }

    } catch (error) {
        console.error(
            "NEXORA Dashboard Error:",
            error
        );

        const errorText = dashboardMessage("خطا", "Error");

        if (tasksElement) tasksElement.textContent = errorText;
        if (completedElement) completedElement.textContent = errorText;
        if (notesElement) notesElement.textContent = errorText;
    }
}

/* =================================
   NUMBER FORMAT
================================= */

function formatDashboardNumber(number) {
    const language = getDashboardLanguage();

    return new Intl.NumberFormat(
        language === "fa" ? "fa-IR" : "en-US"
    ).format(number);
}
