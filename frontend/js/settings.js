
"use strict";

/* =================================
   NEXORA - SETTINGS
================================= */

document.addEventListener("DOMContentLoaded", initializeSettings);

function initializeSettings() {

    // بررسی ورود کاربر
    if (typeof isLoggedIn !== "function" || !isLoggedIn()) {
        window.location.href = "./login.html";
        return;
    }

    loadSavedSettings();

    const themeSelect = document.querySelector("[data-setting-theme]");
    const languageSelect = document.querySelector("[data-setting-language]");
    const saveButton = document.querySelector("[data-settings-save]");

    if (themeSelect) {
        themeSelect.addEventListener("change", () => {
            applySettingsTheme(themeSelect.value);
        });
    }

    if (languageSelect) {
        languageSelect.addEventListener("change", () => {

            const language = getValidLanguage(languageSelect.value);

            if (typeof applyNexoraLanguage === "function") {
                applyNexoraLanguage(language);
            }

            updateSettingsOptionLabels(language);
            updateSaveMessage("");
        });
    }

    if (saveButton) {
        saveButton.addEventListener("click", saveSettings);
    }
}

/* =================================
   VALIDATE SETTINGS
================================= */

function getValidLanguage(language) {
    return language === "en" ? "en" : "fa";
}

function getValidTheme(theme) {
    return theme === "light" ? "light" : "dark";
}

/* =================================
   LOAD SAVED SETTINGS
================================= */

function loadSavedSettings() {

    let savedTheme = "dark";
    let savedLanguage = "fa";

    try {
        savedTheme = getValidTheme(
            localStorage.getItem("nexora-theme")
        );

        savedLanguage = getValidLanguage(
            localStorage.getItem("nexora-language")
        );

    } catch (error) {
        console.error("Settings loading error:", error);
    }

    const themeSelect = document.querySelector("[data-setting-theme]");
    const languageSelect = document.querySelector("[data-setting-language]");

    if (themeSelect) {
        themeSelect.value = savedTheme;
    }

    if (languageSelect) {
        languageSelect.value = savedLanguage;
    }

    applySettingsTheme(savedTheme);

    if (typeof applyNexoraLanguage === "function") {
        applyNexoraLanguage(savedLanguage);
    }

    updateSettingsOptionLabels(savedLanguage);
}

/* =================================
   APPLY THEME
================================= */

function applySettingsTheme(theme) {

    const selectedTheme = getValidTheme(theme);

    document.documentElement.setAttribute(
        "data-theme",
        selectedTheme
    );

    if (document.body) {
        document.body.setAttribute(
            "data-theme",
            selectedTheme
        );
    }

    try {
        localStorage.setItem(
            "nexora-theme",
            selectedTheme
        );
    } catch (error) {
        console.error("Theme storage error:", error);
    }
}

/* =================================
   UPDATE OPTION LABELS
================================= */

function updateSettingsOptionLabels(language) {

    const selectedLanguage = getValidLanguage(language);

    const themeSelect = document.querySelector("[data-setting-theme]");
    const languageSelect = document.querySelector("[data-setting-language]");

    if (themeSelect) {

        themeSelect.querySelectorAll("option").forEach(option => {

            if (option.value === "dark") {
                option.textContent =
                    selectedLanguage === "en" ? "Dark" : "تیره";
            }

            if (option.value === "light") {
                option.textContent =
                    selectedLanguage === "en" ? "Light" : "روشن";
            }
        });
    }

    if (languageSelect) {

        languageSelect.querySelectorAll("option").forEach(option => {

            if (option.value === "fa") {
                option.textContent =
                    selectedLanguage === "en" ? "Persian" : "فارسی";
            }

            if (option.value === "en") {
                option.textContent =
                    selectedLanguage === "en" ? "English" : "انگلیسی";
            }
        });
    }
}

/* =================================
   SAVE SETTINGS
================================= */

function saveSettings() {

    const themeSelect = document.querySelector("[data-setting-theme]");
    const languageSelect = document.querySelector("[data-setting-language]");

    const selectedTheme = getValidTheme(
        themeSelect?.value
    );

    const selectedLanguage = getValidLanguage(
        languageSelect?.value
    );

    applySettingsTheme(selectedTheme);

    if (typeof applyNexoraLanguage === "function") {
        applyNexoraLanguage(selectedLanguage);
    }

    updateSettingsOptionLabels(selectedLanguage);

    updateSaveMessage(
        selectedLanguage === "en"
            ? "Settings saved successfully."
            : "تنظیمات با موفقیت ذخیره شد."
    );
}

/* =================================
   SAVE MESSAGE
================================= */

function updateSaveMessage(messageText) {

    const message = document.querySelector(
        "[data-settings-message]"
    );

    if (!message) return;

    message.textContent = messageText;

    clearTimeout(message._clearTimer);

    if (messageText) {
        message._clearTimer = setTimeout(() => {
            message.textContent = "";
        }, 3000);
    }
}
