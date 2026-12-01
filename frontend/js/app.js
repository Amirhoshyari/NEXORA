
"use strict";

/* =================================
   NEXORA - MAIN APPLICATION
================================= */

document.addEventListener("DOMContentLoaded", () => {
    initializeApp();
});

function initializeApp() {
    loadTheme();
    loadLanguage();
    initializeNavigation();
    registerServiceWorker();

    console.log("NEXORA is running successfully 🚀");
}

/* =================================
   STORAGE HELPERS
================================= */

function getStorageItem(key, fallback = null) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : value;
    } catch (error) {
        console.error("Storage read error:", error);
        return fallback;
    }
}

function setStorageItem(key, value) {
    try {
        localStorage.setItem(key, value);
        return true;
    } catch (error) {
        console.error("Storage write error:", error);
        return false;
    }
}

/* =================================
   THEME MANAGEMENT
================================= */

function loadTheme() {
    const savedTheme = getStorageItem("nexora-theme", "dark");
    applyTheme(savedTheme);
}

function applyTheme(theme) {
    const selectedTheme = theme === "light" ? "light" : "dark";

    document.documentElement.setAttribute("data-theme", selectedTheme);

    if (document.body) {
        document.body.setAttribute("data-theme", selectedTheme);
    }

    return selectedTheme;
}

function changeTheme(theme) {
    if (theme !== "dark" && theme !== "light") {
        return;
    }

    applyTheme(theme);
    setStorageItem("nexora-theme", theme);
}

/* =================================
   LANGUAGE MANAGEMENT
================================= */

function loadLanguage() {
    const savedLanguage = getStorageItem("nexora-language", "fa");

    if (
        savedLanguage !== "fa" &&
        savedLanguage !== "en"
    ) {
        return;
    }

    if (typeof applyNexoraLanguage === "function") {
        applyNexoraLanguage(savedLanguage);
    }
}

/* =================================
   NAVIGATION
================================= */

function initializeNavigation() {
    const links = document.querySelectorAll('a[href^="#"]');

    links.forEach(link => {
        link.addEventListener("click", event => {
            const targetId = link.getAttribute("href");

            if (!targetId || targetId === "#") {
                return;
            }

            const target = document.querySelector(targetId);

            if (!target) {
                return;
            }

            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });
    });
}

/* =================================
   SERVICE WORKER
================================= */

function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) {
        return;
    }

    const isLocalhost =
        location.hostname === "localhost" ||
        location.hostname === "127.0.0.1";

    if (location.protocol !== "https:" && !isLocalhost) {
        console.warn("Service Worker requires HTTPS or localhost.");
        return;
    }

    navigator.serviceWorker.register("../service-worker.js")
        .then(registration => {
            console.log(
                "NEXORA Service Worker registered:",
                registration.scope
            );
        })
        .catch(error => {
            console.error("Service Worker error:", error);
        });
}

/* =================================
   GLOBAL HELPERS
================================= */

function getElement(selector) {
    return document.querySelector(selector);
}

function getAllElements(selector) {
    return document.querySelectorAll(selector);
}

/* =================================
   MESSAGE SYSTEM
================================= */

function showMessage(message) {
    alert(message);
}

/* =================================
   USER SESSION
================================= */

function getAppUser() {
    try {
        return JSON.parse(
            getStorageItem("nexora-user", "null")
        );
    } catch (error) {
        console.error("User data error:", error);
        return null;
    }
}

function getAppUserName() {
    const user = getAppUser();

    return user?.fullName ||
        user?.name ||
        user?.email ||
        "User";
}

/* =================================
   APPLICATION INFORMATION
================================= */

function getAppVersion() {
    return "1.0.0";
}
