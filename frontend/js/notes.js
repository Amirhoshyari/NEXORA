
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
   AUTH HEADERS
================================= */

function getNotesHeaders() {
    const token = typeof getAuthToken === "function"
        ? getAuthToken()
        : localStorage.getItem("nexora-token");

    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token || ""}`
    };
}

/* =================================
   API REQUEST
================================= */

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
            getNoteMessage(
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

    return Array.isArray(data.notes)
        ? data.notes
        : [];
}

/* =================================
   ADD NOTE
================================= */

async function addNote() {
    const input = document.querySelector("[data-note-input]");
    const button = document.querySelector("[data-note-add]");

    if (!input) return;

    const content = input.value.trim();

    if (!content) {
        input.focus();
        return;
    }

    if (content.length > 10000) {
        alert(getNoteMessage(
            "متن یادداشت نباید بیشتر از ۱۰۰۰۰ کاراکتر باشد.",
            "Note cannot exceed 10,000 characters."
        ));
        return;
    }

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
        alert(error.message);

    } finally {
        if (button) button.disabled = false;
    }
}

/* =================================
   DELETE NOTE
================================= */

async function deleteNote(id) {
    const confirmed = confirm(getNoteMessage(
        "آیا از حذف این یادداشت مطمئنی؟",
        "Are you sure you want to delete this note?"
    ));

    if (!confirmed) return;

    try {
        await notesApiRequest(
            `${NOTES_API_URL}/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        await renderNotes();

    } catch (error) {
        console.error("Delete note error:", error);
        alert(error.message);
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

            const content = document.createElement("p");
            content.className = "note-content";
            content.textContent = note.content;

            const date = document.createElement("small");

            const createdAt = note.createdAt || note.created_at;
            const noteDate = new Date(createdAt);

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
            deleteButton.className = "note-delete-button";
            deleteButton.textContent = getNoteMessage("حذف", "Delete");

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
