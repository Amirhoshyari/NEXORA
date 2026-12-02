
"use strict";

/* =================================
   NEXORA - REMINDERS & PUSH NOTIFICATIONS
   Persian Calendar Edition
================================= */

const NEXORA_API_URL = "https://nexora-api-euod.onrender.com/api";
const REMINDERS_API_URL = `${NEXORA_API_URL}/reminders`;
const PUSH_API_URL = `${NEXORA_API_URL}/push`;

let calendarYear = null;
let calendarMonth = null;

const persianDateFormatter = new Intl.DateTimeFormat(
    "en-US-u-ca-persian-nu-latn",
    {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        timeZone: "UTC"
    }
);

const PERSIAN_MONTHS = [
    "فروردین", "اردیبهشت", "خرداد",
    "تیر", "مرداد", "شهریور",
    "مهر", "آبان", "آذر",
    "دی", "بهمن", "اسفند"
];

const PERSIAN_WEEKDAYS = [
    "ش", "ی", "د", "س", "چ", "پ", "ج"
];

document.addEventListener("DOMContentLoaded", initializeReminders);

/* =================================
   INITIALIZATION
================================= */

async function initializeReminders() {
    const form = document.querySelector("[data-reminder-form]");

    if (!form) return;

    if (typeof isLoggedIn === "function" && !isLoggedIn()) {
        window.location.href = "./login.html";
        return;
    }

    createCalendarStyles();
    initializePersianCalendar();
    createNotificationButton();

    form.addEventListener("submit", addReminder);

    await loadReminders();
    await updateNotificationButton();
}

/* =================================
   DIGITS
================================= */

function normalizeDigits(value) {
    const persianDigits = "۰۱۲۳۴۵۶۷۸۹";
    const arabicDigits = "٠١٢٣٤٥٦٧٨٩";

    return String(value)
        .replace(/[۰-۹]/g, digit => persianDigits.indexOf(digit))
        .replace(/[٠-٩]/g, digit => arabicDigits.indexOf(digit))
        .replace(/-/g, "/")
        .trim();
}

function toPersianDigits(value) {
    return String(value).replace(/\d/g, digit =>
        "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]
    );
}

/* =================================
   PERSIAN DATE HELPERS
================================= */

function getPersianDateParts(date) {
    const parts = persianDateFormatter.formatToParts(date);
    const result = {};

    parts.forEach(part => {
        if (part.type !== "literal") {
            result[part.type] = Number(part.value);
        }
    });

    return result;
}

function getCurrentPersianDate() {
    return getPersianDateParts(new Date());
}

function getGregorianDatesForPersianMonth(year, month) {
    const start = Date.UTC(year + 621, 1, 20);
    const dates = [];

    for (let offset = 0; offset < 400; offset++) {
        const date = new Date(start + offset * 86400000);
        const parts = getPersianDateParts(date);

        if (parts.year === year && parts.month === month) {
            dates.push({
                year: date.getUTCFullYear(),
                month: date.getUTCMonth(),
                day: date.getUTCDate(),
                jalaliDay: parts.day,
                weekday: (date.getUTCDay() + 1) % 7
            });
        }
    }

    return dates;
}

function jalaliToGregorian(jalaliYear, jalaliMonth, jalaliDay) {
    if (
        !Number.isInteger(jalaliYear) ||
        !Number.isInteger(jalaliMonth) ||
        !Number.isInteger(jalaliDay) ||
        jalaliYear < 1200 ||
        jalaliYear > 1600 ||
        jalaliMonth < 1 ||
        jalaliMonth > 12 ||
        jalaliDay < 1 ||
        jalaliDay > 31
    ) {
        return null;
    }

    const dates = getGregorianDatesForPersianMonth(
        jalaliYear,
        jalaliMonth
    );

    const selected = dates.find(date =>
        date.jalaliDay === jalaliDay
    );

    if (!selected) return null;

    return {
        year: selected.year,
        month: selected.month,
        day: selected.day
    };
}

/* =================================
   PARSE DATE AND TIME
================================= */

function parseReminderDateTime(dateValue, timeValue) {
    const normalizedDate = normalizeDigits(dateValue);
    const normalizedTime = normalizeDigits(timeValue);

    const dateMatch = normalizedDate.match(
        /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/
    );

    const timeMatch = normalizedTime.match(
        /^(\d{1,2}):(\d{2})$/
    );

    if (!dateMatch || !timeMatch) return null;

    const jalaliYear = Number(dateMatch[1]);
    const jalaliMonth = Number(dateMatch[2]);
    const jalaliDay = Number(dateMatch[3]);

    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);

    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) {
        return null;
    }

    const gregorian = jalaliToGregorian(
        jalaliYear,
        jalaliMonth,
        jalaliDay
    );

    if (!gregorian) return null;

    const result = new Date(
        gregorian.year,
        gregorian.month,
        gregorian.day,
        hour,
        minute,
        0,
        0
    );

    if (
        result.getFullYear() !== gregorian.year ||
        result.getMonth() !== gregorian.month ||
        result.getDate() !== gregorian.day
    ) {
        return null;
    }

    return result;
}

/* =================================
   CALENDAR STYLES
================================= */

function createCalendarStyles() {
    if (document.querySelector("#nexora-calendar-styles")) return;

    const style = document.createElement("style");
    style.id = "nexora-calendar-styles";

    style.textContent = `
        .reminder-calendar-field {
            position: relative;
            min-width: 0;
            width: 100%;
        }

        .reminder-calendar-field input {
            cursor: pointer;
        }

        .nexora-calendar {
            position: absolute;
            top: calc(100% + 10px);
            right: 0;
            width: 310px;
            max-width: min(310px, 90vw);
            padding: 16px;
            background: var(--surface, #111c30);
            border: 1px solid var(--border, #29364b);
            border-radius: 16px;
            box-shadow: 0 12px 35px rgba(0,0,0,.35);
            z-index: 9999;
            direction: rtl;
        }

        .nexora-calendar[hidden] {
            display: none !important;
        }

        .nexora-calendar-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            margin-bottom: 16px;
        }

        .nexora-calendar-title {
            color: var(--text, #fff);
            font-weight: 700;
            font-size: 15px;
        }

        .nexora-calendar-nav {
            width: 38px;
            height: 38px;
            flex-shrink: 0;
            border: 1px solid var(--border, #29364b);
            border-radius: 9px;
            background: var(--surface-light, #1b2940);
            color: var(--text, #fff);
            cursor: pointer;
            font-size: 20px;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        .nexora-calendar-nav:hover {
            background: var(--primary, #7460ff);
        }

        .nexora-calendar-grid {
            display: grid;
            grid-template-columns: repeat(7, minmax(0, 1fr));
            gap: 5px;
            text-align: center;
        }

        .nexora-calendar-weekday {
            padding: 8px 0;
            color: var(--muted, #9aa8bd);
            font-size: 12px;
            font-weight: 700;
        }

        .nexora-calendar-day {
            min-width: 0;
            height: 35px;
            border: none;
            border-radius: 9px;
            background: transparent;
            color: var(--text, #fff);
            cursor: pointer;
            font: inherit;
            font-size: 13px;
        }

        .nexora-calendar-day:hover {
            background: var(--surface-light, #263650);
        }

        .nexora-calendar-day.today {
            border: 1px solid var(--primary, #7460ff);
            color: var(--primary, #998aff);
        }

        .nexora-calendar-day.selected {
            background: var(--primary, #7460ff);
            color: #fff;
        }

        .nexora-calendar-day.empty {
            visibility: hidden;
            cursor: default;
        }

        .nexora-calendar-footer {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            margin-top: 14px;
            padding-top: 12px;
            border-top: 1px solid var(--border, #29364b);
        }

        .nexora-calendar-footer button {
            border: none;
            background: transparent;
            color: var(--primary, #998aff);
            cursor: pointer;
            font: inherit;
            font-size: 12px;
        }

        @media(max-width: 550px) {
            .nexora-calendar {
                width: 290px;
            }
        }
    `;

    document.head.appendChild(style);
}

/* =================================
   INITIALIZE PERSIAN CALENDAR
================================= */

function initializePersianCalendar() {
    const dateInput = document.querySelector("[data-reminder-date]");

    if (!dateInput || dateInput.dataset.calendarInitialized) return;

    dateInput.dataset.calendarInitialized = "true";

    const wrapper = document.createElement("div");
    wrapper.className = "reminder-calendar-field";

    dateInput.parentNode.insertBefore(wrapper, dateInput);
    wrapper.appendChild(dateInput);

    dateInput.readOnly = true;
    dateInput.setAttribute("aria-haspopup", "dialog");
    dateInput.setAttribute("aria-label", "انتخاب تاریخ شمسی");

    const calendar = document.createElement("div");
    calendar.className = "nexora-calendar";
    calendar.hidden = true;
    calendar.setAttribute("role", "dialog");
    calendar.setAttribute("aria-label", "تقویم شمسی");

    wrapper.appendChild(calendar);

    const today = getCurrentPersianDate();

    calendarYear = today.year;
    calendarMonth = today.month;

    dateInput.addEventListener("click", openPersianCalendar);

    dateInput.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            openPersianCalendar();
        }
    });

    calendar.addEventListener("click", event => {
        event.stopPropagation();

        const button = event.target.closest("[data-calendar-action]");

        if (!button || !calendar.contains(button)) return;

        const action = button.dataset.calendarAction;

        if (action === "previous") {
            changeCalendarMonth(-1);
        } else if (action === "next") {
            changeCalendarMonth(1);
        } else if (action === "today") {
            const current = getCurrentPersianDate();
            calendarYear = current.year;
            calendarMonth = current.month;
            renderPersianCalendar();
        } else if (action === "close") {
            closePersianCalendar();
        } else if (action === "select-day") {
            selectCalendarDate(
                calendarYear,
                calendarMonth,
                Number(button.dataset.day)
            );
        }
    });

    document.addEventListener("click", event => {
        if (!wrapper.contains(event.target)) {
            closePersianCalendar();
        }
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closePersianCalendar();
        }
    });

    renderPersianCalendar();
}

/* =================================
   OPEN / CLOSE CALENDAR
================================= */

function openPersianCalendar() {
    const calendar = document.querySelector(".nexora-calendar");
    const input = document.querySelector("[data-reminder-date]");

    if (!calendar) return;

    if (input && input.value.trim()) {
        const match = normalizeDigits(input.value).match(
            /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/
        );

        if (match) {
            calendarYear = Number(match[1]);
            calendarMonth = Number(match[2]);
        }
    }

    calendar.hidden = false;
    renderPersianCalendar();
}

function closePersianCalendar() {
    const calendar = document.querySelector(".nexora-calendar");

    if (calendar) {
        calendar.hidden = true;
    }
}

/* =================================
   RENDER PERSIAN CALENDAR
================================= */

function renderPersianCalendar() {
    const calendar = document.querySelector(".nexora-calendar");

    if (!calendar) return;

    const wasOpen = !calendar.hidden;
    const today = getCurrentPersianDate();

    const dates = getGregorianDatesForPersianMonth(
        calendarYear,
        calendarMonth
    );

    if (!dates.length) return;

    calendar.innerHTML = "";

    const header = document.createElement("div");
    header.className = "nexora-calendar-header";

    const previousButton = document.createElement("button");
    previousButton.type = "button";
    previousButton.className = "nexora-calendar-nav";
    previousButton.textContent = "›";
    previousButton.dataset.calendarAction = "previous";
    previousButton.setAttribute("aria-label", "ماه قبل");

    const title = document.createElement("div");
    title.className = "nexora-calendar-title";
    title.textContent =
        `${PERSIAN_MONTHS[calendarMonth - 1]} ${toPersianDigits(calendarYear)}`;

    const nextButton = document.createElement("button");
    nextButton.type = "button";
    nextButton.className = "nexora-calendar-nav";
    nextButton.textContent = "‹";
    nextButton.dataset.calendarAction = "next";
    nextButton.setAttribute("aria-label", "ماه بعد");

    header.append(previousButton, title, nextButton);

    const grid = document.createElement("div");
    grid.className = "nexora-calendar-grid";

    PERSIAN_WEEKDAYS.forEach(day => {
        const weekday = document.createElement("div");
        weekday.className = "nexora-calendar-weekday";
        weekday.textContent = day;
        grid.appendChild(weekday);
    });

    const firstWeekday = dates[0].weekday;

    for (let i = 0; i < firstWeekday; i++) {
        const empty = document.createElement("div");
        empty.className = "nexora-calendar-day empty";
        grid.appendChild(empty);
    }

    const dateInput = document.querySelector("[data-reminder-date]");
    const selectedValue = dateInput
        ? normalizeDigits(dateInput.value)
        : "";

    dates.forEach(date => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "nexora-calendar-day";
        button.textContent = toPersianDigits(date.jalaliDay);

        const isToday =
            today.year === calendarYear &&
            today.month === calendarMonth &&
            today.day === date.jalaliDay;

        if (isToday) {
            button.classList.add("today");
        }

        const dateString =
            `${calendarYear}/${String(calendarMonth).padStart(2, "0")}/${String(date.jalaliDay).padStart(2, "0")}`;

        if (selectedValue === dateString) {
            button.classList.add("selected");
        }

        button.dataset.calendarAction = "select-day";
        button.dataset.day = date.jalaliDay;

        grid.appendChild(button);
    });

    const footer = document.createElement("div");
    footer.className = "nexora-calendar-footer";

    const todayButton = document.createElement("button");
    todayButton.type = "button";
    todayButton.textContent = "رفتن به امروز";
    todayButton.dataset.calendarAction = "today";

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.textContent = "بستن";
    closeButton.dataset.calendarAction = "close";

    footer.append(todayButton, closeButton);

    calendar.append(header, grid, footer);
    calendar.hidden = !wasOpen;
}

/* =================================
   CHANGE MONTH
================================= */

function changeCalendarMonth(amount) {
    calendarMonth += amount;

    if (calendarMonth > 12) {
        calendarMonth = 1;
        calendarYear++;
    }

    if (calendarMonth < 1) {
        calendarMonth = 12;
        calendarYear--;
    }

    renderPersianCalendar();

    const calendar = document.querySelector(".nexora-calendar");

    if (calendar) {
        calendar.hidden = false;
    }
}

/* =================================
   SELECT DATE
================================= */

function selectCalendarDate(year, month, day) {
    const input = document.querySelector("[data-reminder-date]");

    if (!input) return;

    const formattedDate =
        `${year}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;

    input.value = toPersianDigits(formattedDate);

    input.dispatchEvent(new Event("change", {
        bubbles: true
    }));

    closePersianCalendar();
}

/* =================================
   PUSH NOTIFICATION BUTTON
================================= */

function createNotificationButton() {
    if (document.querySelector("[data-notification-enable]")) return;

    const button = document.createElement("button");

    button.type = "button";
    button.textContent = "🔔 فعال‌سازی اعلان‌های واقعی";
    button.setAttribute("data-notification-enable", "");

    button.style.padding = "12px 18px";
    button.style.marginBottom = "20px";
    button.style.borderRadius = "10px";
    button.style.border = "none";
    button.style.cursor = "pointer";
    button.style.background = "#2563eb";
    button.style.color = "#ffffff";

    const list = document.querySelector("[data-reminder-list]");

    if (list) {
        list.before(button);
    }

    button.addEventListener("click", enablePushNotifications);

    updateNotificationButton();
}

/* =================================
   BASE64 URL TO UINT8 ARRAY
================================= */

function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat(
        (4 - base64String.length % 4) % 4
    );

    const base64 = (base64String + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const rawData = window.atob(base64);

    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }

    return outputArray;
}

/* =================================
   PUSH API REQUEST
================================= */

async function pushRequest(endpoint, options = {}) {
    const token = localStorage.getItem("nexora-token");

    if (!token) {
        throw new Error("برای فعال‌سازی اعلان‌ها ابتدا وارد حساب شو.");
    }

    const response = await fetch(
        `${PUSH_API_URL}${endpoint}`,
        {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`,
                ...(options.headers || {})
            }
        }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.message || "ارتباط با سرویس اعلان برقرار نشد."
        );
    }

    return data;
}

/* =================================
   REGISTER SERVICE WORKER
================================= */

async function registerNexoraServiceWorker() {
    if (!("serviceWorker" in navigator)) {
        throw new Error(
            "مرورگر شما از Service Worker پشتیبانی نمی‌کند."
        );
    }

    if (!window.isSecureContext) {
        throw new Error(
            "برای اعلان واقعی باید سایت روی HTTPS یا localhost اجرا شود."
        );
    }

    const registration = await navigator.serviceWorker.register(
        "../service-worker.js",
        {
            scope: "../"
        }
    );

    await navigator.serviceWorker.ready;

    return registration;
}

/* =================================
   ENABLE PUSH NOTIFICATIONS
================================= */

async function enablePushNotifications() {
    const button = document.querySelector("[data-notification-enable]");

    if (!button) return;

    if (!("Notification" in window)) {
        showReminderMessage(
            "مرورگر شما از اعلان‌ها پشتیبانی نمی‌کند.",
            true
        );
        return;
    }

    if (!("PushManager" in window)) {
        showReminderMessage(
            "مرورگر شما از Push Notification پشتیبانی نمی‌کند.",
            true
        );
        return;
    }

    const token = localStorage.getItem("nexora-token");

    if (!token) {
        showReminderMessage(
            "برای فعال‌سازی اعلان‌ها ابتدا وارد حساب کاربری شو.",
            true
        );
        return;
    }

    if (Notification.permission === "denied") {
        showReminderMessage(
            "اجازه اعلان‌ها در مرورگر مسدود شده است. از تنظیمات سایت آن را فعال کن.",
            true
        );
        return;
    }

    const originalText = button.textContent;

    button.disabled = true;
    button.textContent = "در حال فعال‌سازی...";

    try {
        const permission = await Notification.requestPermission();

        if (permission !== "granted") {
            throw new Error("اجازه نمایش اعلان داده نشد.");
        }

        const registration = await registerNexoraServiceWorker();

        const keyData = await pushRequest("/public-key", {
            method: "GET"
        });

        if (!keyData.publicKey) {
            throw new Error(
                "کلید عمومی VAPID از سرور دریافت نشد."
            );
        }

        let subscription = await registration.pushManager.getSubscription();

        if (!subscription) {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(
                    keyData.publicKey
                )
            });
        }

        const subscriptionData = subscription.toJSON();

        await pushRequest("/subscribe", {
            method: "POST",
            body: JSON.stringify(subscriptionData)
        });

        showReminderMessage(
            "اعلان‌های واقعی NEXORA برای این دستگاه فعال شدند."
        );

        button.textContent = "✓ اعلان‌های واقعی فعال هستند";
        button.style.background = "#16865d";

    } catch (error) {
        console.error("NEXORA Push Setup Error:", error);

        showReminderMessage(
            error.message || "فعال‌سازی اعلان‌ها ناموفق بود.",
            true
        );

        button.textContent = originalText;
        button.style.background = "#9b3545";

    } finally {
        button.disabled = false;
        await updateNotificationButton();
    }
}

/* =================================
   UPDATE NOTIFICATION BUTTON
================================= */

async function updateNotificationButton() {
    const button = document.querySelector("[data-notification-enable]");

    if (!button) return;

    if (!("Notification" in window)) {
        button.textContent = "اعلان‌ها پشتیبانی نمی‌شوند";
        button.disabled = true;
        return;
    }

    if (Notification.permission === "denied") {
        button.textContent = "اعلان‌ها در مرورگر مسدود هستند";
        button.style.background = "#9b3545";
        return;
    }

    if (Notification.permission !== "granted") {
        button.textContent = "🔔 فعال‌سازی اعلان‌های واقعی";
        button.style.background = "#2563eb";
        return;
    }

    try {
        if (!("serviceWorker" in navigator)) {
            button.textContent = "Service Worker پشتیبانی نمی‌شود";
            return;
        }

        const registration = await navigator.serviceWorker.getRegistration(
            "../"
        );

        if (!registration) {
            button.textContent = "🔔 تکمیل فعال‌سازی اعلان‌ها";
            button.style.background = "#2563eb";
            return;
        }

        const subscription = await registration.pushManager.getSubscription();

        if (subscription) {
            button.textContent = "✓ اعلان‌های این دستگاه فعال هستند";
            button.style.background = "#16865d";
        } else {
            button.textContent = "🔔 تکمیل فعال‌سازی اعلان‌ها";
            button.style.background = "#2563eb";
        }

    } catch (error) {
        console.error("Push status error:", error);
        button.textContent = "🔔 فعال‌سازی اعلان‌های واقعی";
    }
}

/* =================================
   REMINDERS API REQUEST
================================= */

async function reminderRequest(endpoint = "", options = {}) {
    const token = localStorage.getItem("nexora-token");

    if (!token) {
        throw new Error("لطفاً ابتدا وارد حساب کاربری شو.");
    }

    const response = await fetch(
        `${REMINDERS_API_URL}${endpoint}`,
        {
            ...options,
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`,
                ...(options.headers || {})
            }
        }
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            data.message || "ارتباط با سرور انجام نشد."
        );
    }

    return data;
}

/* =================================
   LOAD REMINDERS
================================= */

async function loadReminders() {
    const list = document.querySelector("[data-reminder-list]");

    if (!list) return;

    try {
        const data = await reminderRequest();
        const reminders = data.reminders || [];

        renderReminders(reminders);

    } catch (error) {
        if (!list.querySelector(".reminder-item")) {
            list.innerHTML = "";
            showReminderMessage(error.message, true);
        }

        console.error("NEXORA Reminders:", error);
    }
}

/* =================================
   ADD REMINDER
================================= */

async function addReminder(event) {
    event.preventDefault();

    const titleInput = document.querySelector("[data-reminder-title]");
    const descriptionInput = document.querySelector("[data-reminder-description]");
    const dateInput = document.querySelector("[data-reminder-date]");
    const timeInput = document.querySelector("[data-reminder-time]");
    const submitButton = document.querySelector("[data-reminder-submit]");

    if (!titleInput || !dateInput || !timeInput) {
        showReminderMessage("فیلدهای فرم یادآور پیدا نشدند.", true);
        return;
    }

    const title = titleInput.value.trim();
    const description = descriptionInput
        ? descriptionInput.value.trim()
        : "";

    const selectedDate = parseReminderDateTime(
        dateInput.value,
        timeInput.value
    );

    if (!title) {
        showReminderMessage("عنوان یادآور را وارد کن.", true);
        return;
    }

    if (!dateInput.value.trim() || !timeInput.value) {
        showReminderMessage("تاریخ شمسی و ساعت یادآور را وارد کن.", true);
        return;
    }

    if (!selectedDate || Number.isNaN(selectedDate.getTime())) {
        showReminderMessage(
            "تاریخ یا ساعت معتبر نیست. تاریخ را از تقویم انتخاب کن.",
            true
        );
        return;
    }

    if (selectedDate.getTime() <= Date.now()) {
        showReminderMessage("زمان یادآور باید در آینده باشد.", true);
        return;
    }

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "در حال ذخیره...";
    }

    try {
        await reminderRequest("", {
            method: "POST",
            body: JSON.stringify({
                title,
                description,
                remindAt: selectedDate.toISOString()
            })
        });

        document.querySelector("[data-reminder-form]").reset();

        showReminderMessage("یادآور با موفقیت ذخیره شد.");

        await loadReminders();

    } catch (error) {
        showReminderMessage(error.message, true);

    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "+ ثبت یادآور";
        }
    }
}

/* =================================
   RENDER REMINDERS
================================= */

function renderReminders(reminders) {
    const list = document.querySelector("[data-reminder-list]");

    if (!list) return;

    list.innerHTML = "";

    if (!reminders.length) {
        list.innerHTML = `
            <div class="reminder-empty">
                <h3>هنوز یادآوری ثبت نکرده‌ای!</h3>
                <p>اولین یادآورت را از فرم بالا بساز.</p>
            </div>
        `;
        return;
    }

    reminders.forEach(reminder => {
        const id = Number(reminder.id);
        const title = reminder.title || "";
        const description = reminder.description || "";
        const remindAt = reminder.remindAt || reminder.remind_at || "";
        const completed = Boolean(Number(reminder.completed));

        const card = document.createElement("article");
        card.className = "reminder-item";

        if (completed) {
            card.classList.add("reminder-completed");
        }

        const heading = document.createElement("h3");
        heading.textContent = title;

        const descriptionElement = document.createElement("p");
        descriptionElement.textContent = description || "بدون توضیحات";

        const dateElement = document.createElement("span");
        dateElement.className = "reminder-date";
        dateElement.textContent = formatReminderDate(remindAt);

        const status = document.createElement("p");
        status.textContent = completed ? "انجام‌شده" : "در انتظار";

        const actions = document.createElement("div");
        actions.className = "reminder-actions";

        const completeButton = document.createElement("button");
        completeButton.type = "button";
        completeButton.className = "reminder-edit";
        completeButton.textContent = completed ? "بازگرداندن" : "انجام شد";

        completeButton.addEventListener("click", () => {
            toggleReminder(id, !completed);
        });

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.className = "reminder-edit";
        editButton.textContent = "ویرایش";

        editButton.addEventListener("click", () => {
            editReminder(reminder);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "reminder-delete";
        deleteButton.textContent = "حذف";

        deleteButton.addEventListener("click", () => {
            removeReminder(id);
        });

        actions.append(completeButton, editButton, deleteButton);

        card.append(
            heading,
            descriptionElement,
            dateElement,
            status,
            actions
        );

        list.appendChild(card);
    });
}

/* =================================
   FORMAT PERSIAN DATE
================================= */

function formatReminderDate(value) {
    if (!value) return "تاریخ مشخص نشده";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "تاریخ نامعتبر";
    }

    return new Intl.DateTimeFormat("fa-IR", {
        calendar: "persian",
        numberingSystem: "arabext",
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(date);
}

/* =================================
   EDIT REMINDER
================================= */

async function editReminder(reminder) {
    const currentDate = new Date(
        reminder.remindAt || reminder.remind_at
    );

    if (Number.isNaN(currentDate.getTime())) {
        showReminderMessage(
            "تاریخ فعلی یادآور معتبر نیست.",
            true
        );
        return;
    }

    const dateParts = getPersianDateParts(currentDate);

    const currentPersianDate =
        `${dateParts.year}/${String(dateParts.month).padStart(2, "0")}/${String(dateParts.day).padStart(2, "0")}`;

    const currentTime =
        `${String(currentDate.getHours()).padStart(2, "0")}:${String(currentDate.getMinutes()).padStart(2, "0")}`;

    const newTitle = prompt(
        "عنوان جدید یادآور:",
        reminder.title || ""
    );

    if (newTitle === null) return;

    if (!newTitle.trim()) {
        showReminderMessage(
            "عنوان یادآور نمی‌تواند خالی باشد.",
            true
        );
        return;
    }

    const newDescription = prompt(
        "توضیحات جدید:",
        reminder.description || ""
    );

    if (newDescription === null) return;

    const newDate = prompt(
        "تاریخ جدید شمسی را وارد کن (مثلاً ۱۴۰۵/۰۹/۱۵):",
        toPersianDigits(currentPersianDate)
    );

    if (newDate === null) return;

    const newTime = prompt(
        "ساعت جدید را وارد کن (مثلاً ۱۸:۳۰):",
        currentTime
    );

    if (newTime === null) return;

    const selectedDate = parseReminderDateTime(
        newDate,
        newTime
    );

    if (!selectedDate || Number.isNaN(selectedDate.getTime())) {
        showReminderMessage(
            "تاریخ یا ساعت واردشده معتبر نیست.",
            true
        );
        return;
    }

    if (selectedDate.getTime() <= Date.now()) {
        showReminderMessage(
            "زمان یادآور باید در آینده باشد.",
            true
        );
        return;
    }

    try {
        await reminderRequest(`/${reminder.id}`, {
            method: "PATCH",
            body: JSON.stringify({
                title: newTitle.trim(),
                description: newDescription.trim(),
                remindAt: selectedDate.toISOString()
            })
        });

        showReminderMessage(
            "عنوان، توضیحات، تاریخ و ساعت یادآور با موفقیت ویرایش شدند."
        );

        await loadReminders();

    } catch (error) {
        showReminderMessage(error.message, true);
    }
}

/* =================================
   TOGGLE COMPLETED
================================= */

async function toggleReminder(id, completed) {
    try {
        await reminderRequest(`/${id}`, {
            method: "PATCH",
            body: JSON.stringify({ completed })
        });

        await loadReminders();

    } catch (error) {
        showReminderMessage(error.message, true);
    }
}

/* =================================
   DELETE REMINDER
================================= */

async function removeReminder(id) {
    const confirmed = confirm(
        "آیا از حذف این یادآور مطمئنی؟"
    );

    if (!confirmed) return;

    try {
        await reminderRequest(`/${id}`, {
            method: "DELETE"
        });

        showReminderMessage("یادآور حذف شد.");

        await loadReminders();

    } catch (error) {
        showReminderMessage(error.message, true);
    }
}

/* =================================
   MESSAGE
================================= */

function showReminderMessage(message, isError = false) {
    let element = document.querySelector("[data-reminder-message]");

    if (!element) {
        element = document.createElement("div");
        element.setAttribute("data-reminder-message", "");
        element.style.padding = "12px";
        element.style.marginBottom = "15px";
        element.style.borderRadius = "10px";

        const form = document.querySelector("[data-reminder-form]");

        if (form) {
            form.before(element);
        } else {
            const list = document.querySelector("[data-reminder-list]");

            if (list) {
                list.before(element);
            }
        }
    }

    element.textContent = message;
    element.style.color = isError ? "#ff657a" : "#36c98f";
}
