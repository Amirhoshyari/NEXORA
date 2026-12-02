
"use strict";

/* =================================
   NEXORA - NOTES
   SQLite API VERSION
================================= */

const NOTES_API_URL = "http://localhost:3000/api/notes";

document.addEventListener("DOMContentLoaded", initializeNotes);

function initializeNotes() {
    if (typeof isLoggedIn !== "function" || !isLoggedIn()) {
        window.location.href = "./login.html";
        return;
    }

    const addButton = document.querySelector("[data-note-add]");
    const input = document.querySelector("[data-note-input]");

    if (addButton) {
        addButton.addEventListener("click", addNote);
    }

    if (input) {
        input.addEventListener("keydown", event => {
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                addNote();
            }
        });
    }

    renderNotes();
}

/* =================================
   LANGUAGE
================================= */

function getNotesLanguage() {
    try {
        return localStorage.getItem("nexora-language") === "en"
            ? "en"
            : "fa";
    } catch {
        return "fa";
    }
}

/* =================================
   API HELPERS
================================= */

function getNotesHeaders() {
    const token = typeof getAuthToken === "function"
        ? getAuthToken()
        : null;

    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token || ""}`
    };
}

async function notesApiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...getNotesHeaders(),
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        if (typeof logoutUser === "function") {
            logoutUser();
        } else {
            window.location.href = "./login.html";
        }

        throw new Error(data.message || "Authentication required.");
    }

    if (!response.ok) {
        throw new Error(data.message || "Notes request failed.");
    }

    return data;
}

/* =================================
   GET NOTES
================================= */

async function getNotes() {
    const data = await notesApiRequest(NOTES_API_URL);

    return Array.isArray(data.notes) ? data.notes : [];
}

/* =================================
   ADD NOTE
================================= */

async function addNote() {
    const input = document.querySelector("[data-note-input]");

    if (!input) return;

    const content = input.value.trim();

    if (!content) return;

    const button = document.querySelector("[data-note-add]");

    if (button) button.disabled = true;

    try {
        await notesApiRequest(NOTES_API_URL, {
            method: "POST",
            body: JSON.stringify({ content })
        });

        input.value = "";
        await renderNotes();
        input.focus();

    } catch (error) {
        console.error("Add note error:", error);
        alert(
            getNotesLanguage() === "en"
                ? "Could not save the note. Check your server connection."
                : "ذخیره یادداشت انجام نشد. اتصال سرور را بررسی کن."
        );
    } finally {
        if (button) button.disabled = false;
    }
}

/* =================================
   DELETE NOTE
================================= */

async function deleteNote(id) {
    try {
        await notesApiRequest(
            `${NOTES_API_URL}/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        await renderNotes();

    } catch (error) {
        console.error("Delete note error:", error);

        alert(
            getNotesLanguage() === "en"
                ? "Could not delete the note."
                : "حذف یادداشت انجام نشد."
        );
    }
}

/* =================================
   RENDER NOTES
================================= */

async function renderNotes() {
    const container = document.querySelector("[data-note-list]");

    if (!container) return;

    const language = getNotesLanguage();

    container.textContent = language === "en"
        ? "Loading notes..."
        : "در حال دریافت یادداشت‌ها...";

    try {
        const notes = await getNotes();

        container.innerHTML = "";

        if (notes.length === 0) {
            container.textContent = language === "en"
                ? "You haven't added any notes yet."
                : "هنوز یادداشتی ثبت نکرده‌ای.";

            return;
        }

        notes.forEach(note => {
            if (!note || typeof note.content !== "string") return;

            const card = document.createElement("article");
            card.className = "note-card";

            const content = document.createElement("p");
            content.textContent = note.content;

            const date = document.createElement("small");
            const noteDate = new Date(note.createdAt);

            date.textContent = isNaN(noteDate.getTime())
                ? ""
                : new Intl.DateTimeFormat(
                    language === "en" ? "en-US" : "fa-IR",
                    {
                        dateStyle: "medium",
                        timeStyle: "short",
                        calendar: language === "fa" ? "persian" : "gregory"
                    }
                ).format(noteDate);

            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = language === "en"
                ? "Delete"
                : "حذف";

            deleteButton.setAttribute(
                "aria-label",
                language === "en"
                    ? "Delete this note"
                    : "حذف این یادداشت"
            );

            deleteButton.addEventListener("click", () => {
                deleteNote(note.id);
            });

            card.append(content, date, deleteButton);
            container.appendChild(card);
        });

    } catch (error) {
        console.error("Load notes error:", error);

        container.textContent = language === "en"
            ? "Could not load notes. Check your server connection."
            : "دریافت یادداشت‌ها انجام نشد. اتصال سرور را بررسی کن.";
    }
}
