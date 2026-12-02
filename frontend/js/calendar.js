
"use strict";

/* =================================
   NEXORA - SMART CALENDAR
================================= */

let calendarDate = new Date();
let selectedDate = null;

document.addEventListener("DOMContentLoaded", initializeCalendar);

/* =================================
   INITIALIZE
================================= */

function initializeCalendar() {

    if (typeof isLoggedIn !== "function" || !isLoggedIn()) {
        window.location.href = "./login.html";
        return;
    }

    const previousButton = document.querySelector("[data-calendar-prev]");
    const nextButton = document.querySelector("[data-calendar-next]");

    if (previousButton) {
        previousButton.addEventListener("click", () => {
            changeCalendarMonth(-1);
        });
    }

    if (nextButton) {
        nextButton.addEventListener("click", () => {
            changeCalendarMonth(1);
        });
    }

    renderCalendar();
}

/* =================================
   LANGUAGE
================================= */

function getCalendarLanguage() {
    return localStorage.getItem("nexora-language") === "en"
        ? "en"
        : "fa";
}

function isEnglishCalendar() {
    return getCalendarLanguage() === "en";
}

/* =================================
   FORMATTERS
================================= */

function getCalendarFormatters() {

    const english = isEnglishCalendar();

    const locale = english ? "en-US" : "fa-IR";
    const calendar = english ? "gregory" : "persian";

    return {
        title: new Intl.DateTimeFormat(locale, {
            year: "numeric",
            month: "long",
            calendar
        }),

        fullDate: new Intl.DateTimeFormat(locale, {
            dateStyle: "full",
            calendar
        }),

        number: new Intl.NumberFormat(locale, {
            useGrouping: false
        })
    };
}

/* =================================
   MONTH CALCULATIONS
================================= */

function getMonthParts(date) {

    const calendar = isEnglishCalendar()
        ? "gregory"
        : "persian";

    const formatter = new Intl.DateTimeFormat(
        `en-US-u-ca-${calendar}`,
        {
            year: "numeric",
            month: "numeric"
        }
    );

    const parts = formatter.formatToParts(date);

    return {
        year: Number(parts.find(part => part.type === "year").value),
        month: Number(parts.find(part => part.type === "month").value)
    };
}

function isSameCalendarMonth(date1, date2) {

    const first = getMonthParts(date1);
    const second = getMonthParts(date2);

    return first.year === second.year &&
        first.month === second.month;
}

function getCalendarMonthStart(date) {

    const current = new Date(date);
    current.setHours(12, 0, 0, 0);

    while (true) {

        const previous = new Date(current);
        previous.setDate(previous.getDate() - 1);

        if (!isSameCalendarMonth(current, previous)) {
            break;
        }

        current.setTime(previous.getTime());
    }

    return current;
}

/* =================================
   CHANGE MONTH
================================= */

function changeCalendarMonth(amount) {

    const firstDay = getCalendarMonthStart(calendarDate);

    if (amount > 0) {
        firstDay.setDate(firstDay.getDate() + 32);
    } else {
        firstDay.setDate(firstDay.getDate() - 1);
    }

    calendarDate = getCalendarMonthStart(firstDay);

    renderCalendar();
}

/* =================================
   WEEKDAY HEADERS
================================= */

function updateCalendarWeekdays() {

    const container = document.querySelector(".calendar-weekdays");

    if (!container) return;

    const weekdays = isEnglishCalendar()
        ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        : ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];

    container.innerHTML = "";

    weekdays.forEach(day => {

        const element = document.createElement("span");
        element.textContent = day;

        container.appendChild(element);
    });
}

/* =================================
   RENDER CALENDAR
================================= */

function renderCalendar() {

    const container = document.querySelector("[data-calendar-grid]");
    const title = document.querySelector("[data-calendar-title]");

    if (!container) return;

    const english = isEnglishCalendar();
    const formatters = getCalendarFormatters();

    const firstDay = getCalendarMonthStart(calendarDate);

    if (title) {
        title.textContent = formatters.title.format(firstDay);
    }

    updateCalendarWeekdays();

    container.innerHTML = "";

    const startingDay = english
        ? firstDay.getDay()
        : (firstDay.getDay() + 1) % 7;

    /* EMPTY DAYS */

    for (let i = 0; i < startingDay; i++) {

        const empty = document.createElement("div");

        empty.className = "calendar-day empty";
        empty.setAttribute("aria-hidden", "true");

        container.appendChild(empty);
    }

    /* MONTH DAYS */

    const current = new Date(firstDay);
    let dayNumber = 1;

    while (isSameCalendarMonth(firstDay, current)) {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "calendar-day";

        button.textContent = formatters.number.format(dayNumber);

        const dayDate = new Date(current);
        const today = new Date();

        const isToday =
            dayDate.getFullYear() === today.getFullYear() &&
            dayDate.getMonth() === today.getMonth() &&
            dayDate.getDate() === today.getDate();

        if (isToday) {
            button.classList.add("today");
            button.setAttribute("aria-label", english ? "Today" : "امروز");
        }

        if (
            selectedDate &&
            dayDate.getFullYear() === selectedDate.getFullYear() &&
            dayDate.getMonth() === selectedDate.getMonth() &&
            dayDate.getDate() === selectedDate.getDate()
        ) {
            button.classList.add("selected");
            button.setAttribute("aria-pressed", "true");
        } else {
            button.setAttribute("aria-pressed", "false");
        }

        button.addEventListener("click", () => {
            selectCalendarDay(dayDate);
        });

        container.appendChild(button);

        current.setDate(current.getDate() + 1);
        dayNumber++;
    }

    updateSelectedDate();
}

/* =================================
   SELECT DATE
================================= */

function selectCalendarDay(date) {

    selectedDate = new Date(date);
    selectedDate.setHours(12, 0, 0, 0);

    updateSelectedDate();
    renderCalendar();
}

/* =================================
   UPDATE SELECTED DATE
================================= */

function updateSelectedDate() {

    const output = document.querySelector("[data-calendar-selected]");
    const label = document.querySelector(".calendar-selected strong");

    if (!output) return;

    const english = isEnglishCalendar();
    const formatters = getCalendarFormatters();

    if (label) {
        label.textContent = english
            ? "Selected date: "
            : "تاریخ انتخاب‌شده: ";
    }

    if (!selectedDate) {

        output.textContent = english
            ? "No date selected yet."
            : "هنوز تاریخی انتخاب نشده است.";

        return;
    }

    output.textContent = formatters.fullDate.format(selectedDate);
}
