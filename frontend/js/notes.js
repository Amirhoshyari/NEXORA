
"use strict";

/* =================================
   NEXORA - NOTES
   SQLITE API VERSION
================================= */

const NOTES_API_URL = "https://nexora-api-euod.onrender.com/api/notes";

document.addEventListener("DOMContentLoaded", initializeNotes);

/* =================================
   INITIALIZE
================================= */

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

function getNoteMessage(fa, en) {
    return getNotesLanguage() === "en" ? en : fa;
}

/* =================================
   API HELPERS
================================= */

function getNotesHeaders() {
    const token = localStorage.getItem("nexora-token");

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

        throw new Error(
            data.message || getNoteMessage(
                "نشست شما منقضی شده است.",
                "Your session has expired."
            )
        );
    }

    if (!response.ok) {
        throw new Error(
            data.message || getNoteMessage(
                "درخواست یادداشت انجام نشد.",
                "Notes request failed."
            )
        );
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

    if (!content) {
        input.focus();
        return;
    }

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
            getNoteMessage(
                "ذخیره یادداشت انجام نشد. اتصال سرور را بررسی کن.",
                "Could not save the note. Check your server connection."
            )
        );

    } finally {
        if (button) button.disabled = false;
    }
}

/* =================================
   DELETE NOTE
================================= */

async function deleteNote(id) {
    const confirmed = confirm(
        getNoteMessage(
            "آیا از حذف این یادداشت مطمئنی؟",
            "Are you sure you want to delete this note?"
        )
    );

    if (!confirmed) return;

    try {
        await notesApiRequest(
            `${NOTES_API_URL}/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        await renderNotes();

    } catch (error) {
        console.error("Delete note error:", error);

        alert(
            getNoteMessage(
                "حذف یادداشت انجام نشد.",
                "Could not delete the note."
            )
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

    container.textContent = getNoteMessage(
        "در حال دریافت یادداشت‌ها...",
        "Loading notes..."
    );

    try {
        const notes = await getNotes();

        container.innerHTML = "";

        if (notes.length === 0) {
            container.textContent = getNoteMessage(
                "هنوز یادداشتی ثبت نکرده‌ای.",
                "You haven't added any notes yet."
            );

            return;
        }

        notes.forEach(note => {
            if (!note || typeof note.content !== "string") return;

            const card = document.createElement("article");

            card.className = "note-card";

            /* CONTENT */

            const content = document.createElement("p");

            content.textContent = note.content;

            /* DATE */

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

            /* DELETE BUTTON */

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";

            deleteButton.textContent = getNoteMessage(
                "حذف",
                "Delete"
            );

            deleteButton.setAttribute(
                "aria-label",
                getNoteMessage(
                    "حذف این یادداشت",
                    "Delete this note"
                )
            );

            deleteButton.addEventListener("click", () => {
                deleteNote(note.id);
            });

            card.append(content, date, deleteButton);

            container.appendChild(card);
        });

    } catch (error) {
        console.error("Load notes error:", error);

        container.textContent = getNoteMessage(
            "دریافت یادداشت‌ها انجام نشد. اتصال سرور را بررسی کن.",
            "Could not load notes. Check your server connection."
        );
    }
}
