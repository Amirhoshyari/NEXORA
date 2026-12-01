
"use strict";

/* =================================
   NEXORA - TRANSLATIONS
================================= */

const NEXORA_TRANSLATIONS = {

    fa: {
        appName: "NEXORA",
        dashboard: "داشبورد",
        assistant: "دستیار هوشمند",
        tasks: "مدیریت کارها",
        calendar: "تقویم",
        notes: "یادداشت‌ها",
        settings: "تنظیمات",
        mainMenu: "منوی اصلی",
        version: "نسخه 1.0.0",
        footerText: "مرکز فرماندهی هوشمند برای مدیریت بهتر زندگی و کارهای روزانه.",
        welcome: "به NEXORA خوش آمدی!",
        welcomeDescription: "امروز فرصت تازه‌ای برای مدیریت بهتر زمان و رسیدن به اهدافت است.",
        dashboardDescription: "امروز فرصت تازه‌ای برای مدیریت بهتر زمان و رسیدن به اهدافت است.",
        quickAccess: "دسترسی سریع",
        totalTasks: "کل وظایف",
        completedTasks: "وظایف انجام‌شده",
        savedNotes: "یادداشت‌ها",
        totalTasksDescription: "تعداد تمام وظایف ثبت‌شده",
        completedTasksDescription: "تعداد وظایف انجام‌شده",
        notesDescription: "تعداد یادداشت‌های ذخیره‌شده",
        quickAssistant: "با دستیار هوشمند NEXORA گفتگو کن.",
        quickTasks: "کارهای روزانه خودت رو مدیریت کن.",
        quickCalendar: "برنامه‌ها و تاریخ‌های مهم رو ببین.",
        quickNotes: "ایده‌ها و نوشته‌های خودت رو ذخیره کن.",
        quickSettings: "ظاهر و تنظیمات برنامه رو تغییر بده.",
        addTask: "افزودن وظیفه",
        taskPlaceholder: "وظیفه جدیدت رو بنویس...",
        taskList: "فهرست وظایف من",
        delete: "حذف",
        addNote: "ذخیره یادداشت",
        notePlaceholder: "یادداشت جدیدت رو بنویس...",
        notesList: "یادداشت‌های ذخیره‌شده",
        calendarTitle: "تقویم هوشمند",
        calendarDescription: "تاریخ‌ها و برنامه‌های مهم خودت رو مدیریت کن.",
        selectedDate: "تاریخ انتخاب‌شده",
        noDate: "هنوز تاریخی انتخاب نشده",
        assistantTitle: "دستیار هوشمند NEXORA",
        assistantDescription: "اینجا می‌تونی با دستیار هوشمند خودت گفتگو کنی.",
        assistantWelcome: "سلام! من دستیار هوشمند NEXORA هستم. چطور می‌تونم کمکت کنم؟",
        messagePlaceholder: "پیامت رو اینجا بنویس...",
        send: "ارسال",
        theme: "ظاهر برنامه",
        themeDescription: "پوسته برنامه",
        dark: "تیره",
        light: "روشن",
        language: "زبان برنامه",
        languageDescription: "زبان موردنظر",
        persian: "فارسی",
        english: "انگلیسی",
        saveSettings: "ذخیره تنظیمات",
        settingsSaved: "تنظیمات با موفقیت ذخیره شد.",
        footerRights: "تمامی حقوق محفوظ است.",
        today: "امروز",
        loading: "در حال بارگذاری...",
        error: "خطایی رخ داد.",
        cancel: "لغو",
        confirm: "تأیید",
        search: "جستجو",
        emptyList: "هنوز موردی ثبت نشده است."
    },

    en: {
        appName: "NEXORA",
        dashboard: "Dashboard",
        assistant: "AI Assistant",
        tasks: "Task Management",
        calendar: "Calendar",
        notes: "Notes",
        settings: "Settings",
        mainMenu: "Main Menu",
        version: "Version 1.0.0",
        footerText: "Your smart command center for managing everyday life and tasks.",
        welcome: "Welcome to NEXORA!",
        welcomeDescription: "Today is a new opportunity to manage your time and achieve your goals.",
        dashboardDescription: "Today is a new opportunity to manage your time and achieve your goals.",
        quickAccess: "Quick Access",
        totalTasks: "Total Tasks",
        completedTasks: "Completed Tasks",
        savedNotes: "Notes",
        totalTasksDescription: "Total number of registered tasks",
        completedTasksDescription: "Number of completed tasks",
        notesDescription: "Number of saved notes",
        quickAssistant: "Chat with the NEXORA AI assistant.",
        quickTasks: "Manage your daily tasks.",
        quickCalendar: "View your important dates and schedules.",
        quickNotes: "Save your ideas and notes.",
        quickSettings: "Change the appearance and settings of the app.",
        addTask: "Add Task",
        taskPlaceholder: "Write a new task...",
        taskList: "My Tasks",
        delete: "Delete",
        addNote: "Save Note",
        notePlaceholder: "Write a new note...",
        notesList: "Saved Notes",
        calendarTitle: "Smart Calendar",
        calendarDescription: "Manage your important dates and schedules.",
        selectedDate: "Selected Date",
        noDate: "No date selected yet",
        assistantTitle: "NEXORA AI Assistant",
        assistantDescription: "Chat with your personal AI assistant here.",
        assistantWelcome: "Hello! I'm NEXORA's AI assistant. How can I help you?",
        messagePlaceholder: "Write your message here...",
        send: "Send",
        theme: "Appearance",
        themeDescription: "Application theme",
        dark: "Dark",
        light: "Light",
        language: "Application Language",
        languageDescription: "Preferred language",
        persian: "Persian",
        english: "English",
        saveSettings: "Save Settings",
        settingsSaved: "Settings saved successfully.",
        footerRights: "All rights reserved.",
        today: "Today",
        loading: "Loading...",
        error: "An error occurred.",
        cancel: "Cancel",
        confirm: "Confirm",
        search: "Search",
        emptyList: "Nothing has been added yet."
    }
};

/* =================================
   STORAGE HELPERS
================================= */

function getSavedLanguage() {
    try {
        const language = localStorage.getItem("nexora-language");

        return language === "en" ? "en" : "fa";
    } catch {
        return "fa";
    }
}

/* =================================
   APPLY LANGUAGE
================================= */

function applyNexoraLanguage(language) {

    const selectedLanguage =
        Object.prototype.hasOwnProperty.call(
            NEXORA_TRANSLATIONS,
            language
        )
            ? language
            : "fa";

    const translations = NEXORA_TRANSLATIONS[selectedLanguage];

    const direction = selectedLanguage === "fa" ? "rtl" : "ltr";

    document.documentElement.lang = selectedLanguage;
    document.documentElement.dir = direction;

    if (document.body) {
        document.body.dir = direction;
    }

    // ترجمه متن عناصر
    document.querySelectorAll("[data-i18n]").forEach(element => {
        const key = element.dataset.i18n;

        if (Object.prototype.hasOwnProperty.call(translations, key)) {
            element.textContent = translations[key];
        }
    });

    // ترجمه placeholder
    document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
        const key = element.dataset.i18nPlaceholder;

        if (Object.prototype.hasOwnProperty.call(translations, key)) {
            element.placeholder = translations[key];
        }
    });

    // ترجمه عنوان عناصر
    document.querySelectorAll("[data-i18n-title]").forEach(element => {
        const key = element.dataset.i18nTitle;

        if (Object.prototype.hasOwnProperty.call(translations, key)) {
            element.title = translations[key];
        }
    });

    // ترجمه aria-label
    document.querySelectorAll("[data-i18n-aria-label]").forEach(element => {
        const key = element.dataset.i18nAriaLabel;

        if (Object.prototype.hasOwnProperty.call(translations, key)) {
            element.setAttribute("aria-label", translations[key]);
        }
    });

    // ترجمه عنوان صفحه
    const pageTitle = document.querySelector("[data-i18n-page-title]");

    if (pageTitle) {
        const key = pageTitle.dataset.i18nPageTitle;

        if (translations[key]) {
            document.title = translations[key];
        }
    }

    try {
        localStorage.setItem("nexora-language", selectedLanguage);
    } catch (error) {
        console.error("Language storage error:", error);
    }

    return selectedLanguage;
}

/* =================================
   GET TRANSLATION
================================= */

function getNexoraTranslation(key) {

    const language = getSavedLanguage();

    return (
        NEXORA_TRANSLATIONS[language][key] ??
        NEXORA_TRANSLATIONS.fa[key] ??
        key
    );
}

/* =================================
   INITIALIZE LANGUAGE
================================= */

document.addEventListener("DOMContentLoaded", () => {
    applyNexoraLanguage(getSavedLanguage());
});
