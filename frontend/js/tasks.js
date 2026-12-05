
"use strict";

/* =================================
   NEXORA - TASK MANAGEMENT
================================= */

const TASKS_API_URL = "https://nexora-api-euod.onrender.com/api/tasks";

let nexoraTasks = [];

document.addEventListener("DOMContentLoaded", initializeTasks);

/* =================================
   INITIALIZE
================================= */

function initializeTasks() {
    if (typeof isLoggedIn !== "function" || !isLoggedIn()) {
        window.location.href = "./login.html";
        return;
    }

    const addButton = document.querySelector("[data-task-add]");
    const input = document.querySelector("[data-task-input]");

    if (addButton) {
        addButton.addEventListener("click", addTask);
    }

    if (input) {
        input.addEventListener("keydown", event => {
            if (event.key === "Enter") {
                event.preventDefault();
                addTask();
            }
        });
    }

    loadTasks();
}

/* =================================
   AUTH HEADERS
================================= */

function getTasksHeaders() {
    const token = localStorage.getItem("nexora-token");

    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token || ""}`
    };
}

/* =================================
   LANGUAGE
================================= */

function getTasksLanguage() {
    try {
        return localStorage.getItem("nexora-language") === "en"
            ? "en"
            : "fa";
    } catch {
        return "fa";
    }
}

function getTaskMessage(fa, en) {
    return getTasksLanguage() === "en" ? en : fa;
}

/* =================================
   API REQUEST
================================= */

async function tasksRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...getTasksHeaders(),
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
            getTaskMessage(
                "نشست شما منقضی شده است.",
                "Your session has expired."
            )
        );
    }

    if (!response.ok) {
        throw new Error(
            data.message || getTaskMessage(
                "درخواست انجام نشد.",
                "Request failed."
            )
        );
    }

    return data;
}

/* =================================
   LOAD TASKS
================================= */

async function loadTasks() {
    const container = document.querySelector("[data-task-list]");

    if (container) {
        container.textContent = getTaskMessage(
            "در حال دریافت وظایف...",
            "Loading tasks..."
        );
    }

    try {
        const data = await tasksRequest(TASKS_API_URL);

        nexoraTasks = Array.isArray(data.tasks)
            ? data.tasks
            : [];

        renderTasks();

    } catch (error) {
        console.error("Load tasks error:", error);

        updateTaskStatistics();

        if (container) {
            container.textContent = getTaskMessage(
                "دریافت وظایف انجام نشد. اتصال سرور را بررسی کن.",
                "Could not load tasks. Check the server connection."
            );
        }
    }
}

/* =================================
   UPDATE STATISTICS
================================= */

function updateTaskStatistics() {
    const totalElement = document.querySelector("[data-tasks-total]");
    const completedElement = document.querySelector("[data-tasks-completed]");

    const total = nexoraTasks.length;

    const completed = nexoraTasks.filter(task => {
        return Boolean(task.completed);
    }).length;

    const formatNumber = number => {
        return getTasksLanguage() === "fa"
            ? number.toLocaleString("fa-IR")
            : number.toLocaleString("en-US");
    };

    if (totalElement) {
        totalElement.textContent = formatNumber(total);
    }

    if (completedElement) {
        completedElement.textContent = formatNumber(completed);
    }
}

/* =================================
   ADD TASK
================================= */

async function addTask() {
    const input = document.querySelector("[data-task-input]");
    const button = document.querySelector("[data-task-add]");

    if (!input) return;

    const title = input.value.trim();

    if (!title) {
        input.focus();
        return;
    }

    if (title.length > 500) {
        alert(getTaskMessage(
            "عنوان وظیفه نباید بیشتر از ۵۰۰ کاراکتر باشد.",
            "Task title cannot exceed 500 characters."
        ));
        return;
    }

    if (button) button.disabled = true;

    try {
        await tasksRequest(TASKS_API_URL, {
            method: "POST",
            body: JSON.stringify({ title })
        });

        input.value = "";

        await loadTasks();

        input.focus();

    } catch (error) {
        console.error("Add task error:", error);
        alert(error.message);

    } finally {
        if (button) button.disabled = false;
    }
}

/* =================================
   TOGGLE TASK
================================= */

async function toggleTask(id, completed) {
    try {
        await tasksRequest(`${TASKS_API_URL}/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify({ completed })
        });

        await loadTasks();

    } catch (error) {
        console.error("Update task error:", error);
        alert(error.message);
        await loadTasks();
    }
}

/* =================================
   DELETE TASK
================================= */

async function deleteTask(id) {
    const confirmed = confirm(
        getTaskMessage(
            "آیا از حذف این وظیفه مطمئنی؟",
            "Are you sure you want to delete this task?"
        )
    );

    if (!confirmed) return;

    try {
        await tasksRequest(
            `${TASKS_API_URL}/${encodeURIComponent(id)}`,
            { method: "DELETE" }
        );

        await loadTasks();

    } catch (error) {
        console.error("Delete task error:", error);
        alert(error.message);
    }
}

/* =================================
   RENDER TASKS
================================= */

function renderTasks() {
    const container = document.querySelector("[data-task-list]");

    if (!container) return;

    container.innerHTML = "";

    updateTaskStatistics();

    if (nexoraTasks.length === 0) {
        const empty = document.createElement("div");

        empty.className = "task-empty";

        empty.textContent = getTaskMessage(
            "هنوز وظیفه‌ای ثبت نکرده‌ای. اولین وظیفه‌ات رو اضافه کن!",
            "You haven't added any tasks yet. Add your first task!"
        );

        container.appendChild(empty);
        return;
    }

    nexoraTasks.forEach(task => {
        const item = document.createElement("div");

        item.className = "task-item";

        if (task.completed) {
            item.classList.add("completed");
        }

        /* CHECKBOX */

        const checkbox = document.createElement("input");

        checkbox.type = "checkbox";
        checkbox.checked = Boolean(task.completed);

        checkbox.setAttribute(
            "aria-label",
            getTaskMessage(
                "علامت‌گذاری وظیفه به‌عنوان انجام‌شده",
                "Mark task as completed"
            )
        );

        checkbox.addEventListener("change", () => {
            toggleTask(task.id, checkbox.checked);
        });

        /* TITLE */

        const title = document.createElement("span");

        title.className = "task-title";
        title.textContent = task.title;

        /* ACTIONS */

        const actions = document.createElement("div");

        actions.className = "task-actions";

        const statusButton = document.createElement("button");

        statusButton.type = "button";

        statusButton.textContent = task.completed
            ? getTaskMessage("بازگرداندن", "Undo")
            : getTaskMessage("انجام شد", "Complete");

        statusButton.addEventListener("click", () => {
            toggleTask(task.id, !Boolean(task.completed));
        });

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = getTaskMessage("حذف", "Delete");

        deleteButton.setAttribute(
            "aria-label",
            getTaskMessage("حذف وظیفه", "Delete task")
        );

        deleteButton.addEventListener("click", () => {
            deleteTask(task.id);
        });

        actions.append(statusButton, deleteButton);

        item.append(checkbox, title, actions);

        container.appendChild(item);
    });
}
