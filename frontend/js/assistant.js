
"use strict";

/* =========================================
   NEXORA - MULTI CONVERSATION ASSISTANT
========================================= */

(() => {
    const API_BASE = "https://nexora-api-euod.onrender.com/api";

    const elements = {
        messages: document.querySelector("[data-assistant-messages]"),
        input: document.querySelector("[data-assistant-input]"),
        send: document.querySelector("[data-assistant-send]"),
        conversationList: document.querySelector("[data-conversation-list]"),
        newConversation: document.querySelector("[data-new-conversation]")
    };

    let conversations = [];
    let activeConversationId = null;
    let isSending = false;
    let isLoading = false;

    /* =========================================
       AUTHENTICATION
    ========================================= */

    function getToken() {
        if (typeof getAuthToken === "function") {
            return getAuthToken();
        }

        return localStorage.getItem("nexora-token");
    }

    function authHeaders() {
        const token = getToken();

        return {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        };
    }

    /* =========================================
       API REQUEST
    ========================================= */

    async function apiRequest(endpoint, options = {}) {
        const token = getToken();

        if (!token) {
            window.location.href = "./login.html";
            throw new Error("برای استفاده از دستیار ابتدا وارد حساب کاربری شو.");
        }

        const response = await fetch(`${API_BASE}${endpoint}`, {
            ...options,
            headers: {
                ...authHeaders(),
                ...(options.headers || {})
            }
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (response.status === 401 || response.status === 403) {
            localStorage.removeItem("nexora-token");
            localStorage.removeItem("nexora-user");
            window.location.href = "./login.html";

            throw new Error("نشست کاربری منقضی شده است. دوباره وارد شو.");
        }

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message ||
                data.error ||
                "ارتباط با سرور با مشکل مواجه شد."
            );
        }

        return data;
    }

    /* =========================================
       SAFE HTML
    ========================================= */

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            };

            return entities[character];
        });
    }

    function formatMessage(value) {
        let text = escapeHTML(value);

        text = text.replace(
            /```([\s\S]*?)```/g,
            "<pre><code>$1</code></pre>"
        );

        text = text.replace(
            /`([^`]+)`/g,
            "<code>$1</code>"
        );

        text = text.replace(
            /\*\*(.*?)\*\*/g,
            "<strong>$1</strong>"
        );

        text = text.replace(
            /\*(.*?)\*/g,
            "<em>$1</em>"
        );

        text = text.replace(
            /^### (.+)$/gm,
            "<h4>$1</h4>"
        );

        text = text.replace(
            /^## (.+)$/gm,
            "<h3>$1</h3>"
        );

        text = text.replace(
            /^# (.+)$/gm,
            "<h2>$1</h2>"
        );

        text = text.replace(
            /^- (.+)$/gm,
            "• $1"
        );

        return text.replace(/\n/g, "<br>");
    }

    /* =========================================
       MESSAGE RENDERING
    ========================================= */

    function addMessage(role, content) {
        if (!elements.messages) return;

        const message = document.createElement("div");
        const isUser = role === "user";

        message.className = isUser
            ? "assistant-message user-message"
            : "assistant-message bot-message";

        message.style.cssText = `
            max-width: 85%;
            width: fit-content;
            padding: 13px 16px;
            border-radius: 14px;
            line-height: 1.9;
            overflow-wrap: anywhere;
            ${isUser
                ? "align-self: flex-start; background: var(--primary); color: white;"
                : "align-self: flex-end; background: var(--surface-light); color: var(--text);"
            }
        `;

        const label = document.createElement("div");
        label.style.cssText = `
            font-size: 11px;
            opacity: 0.7;
            margin-bottom: 5px;
        `;

        label.textContent = isUser ? "شما" : "NEXORA AI";

        const body = document.createElement("div");
        body.className = "message-content";
        body.innerHTML = formatMessage(content);

        message.appendChild(label);
        message.appendChild(body);

        elements.messages.appendChild(message);
        scrollToBottom();
    }

    function scrollToBottom() {
        if (!elements.messages) return;

        elements.messages.scrollTop =
            elements.messages.scrollHeight;
    }

    function clearMessages() {
        if (!elements.messages) return;
        elements.messages.innerHTML = "";
    }

    function showMessagePlaceholder(message) {
        if (!elements.messages) return;

        clearMessages();

        const placeholder = document.createElement("div");
        placeholder.className = "conversation-empty";
        placeholder.textContent = message;

        elements.messages.appendChild(placeholder);
    }

    /* =========================================
       LOADING INDICATOR
    ========================================= */

    function showTyping() {
        const typing = document.createElement("div");

        typing.id = "nexoraTyping";
        typing.style.cssText = `
            align-self: flex-end;
            padding: 12px 16px;
            border-radius: 12px;
            background: var(--surface-light);
            color: var(--muted);
        `;

        typing.textContent = "NEXORA در حال پاسخ‌گویی است...";

        elements.messages.appendChild(typing);
        scrollToBottom();
    }

    function removeTyping() {
        document.getElementById("nexoraTyping")?.remove();
    }

    /* =========================================
       CONVERSATION LIST
    ========================================= */

    function renderConversations() {
        if (!elements.conversationList) return;

        elements.conversationList.innerHTML = "";

        if (conversations.length === 0) {
            const empty = document.createElement("div");
            empty.className = "conversation-empty";
            empty.textContent = "هنوز گفتگویی وجود ندارد.";
            elements.conversationList.appendChild(empty);
            return;
        }

        conversations.forEach(conversation => {
            const item = document.createElement("div");

            item.className = "conversation-item";

            if (
                String(conversation.id) ===
                String(activeConversationId)
            ) {
                item.classList.add("active");
            }

            const selectButton = document.createElement("button");

            selectButton.type = "button";
            selectButton.className = "conversation-select";
            selectButton.textContent =
                conversation.title || "گفتگوی جدید";

            selectButton.title = selectButton.textContent;

            selectButton.addEventListener("click", () => {
                selectConversation(conversation.id);
            });

            const actions = document.createElement("div");
            actions.className = "conversation-actions";

            const renameButton = document.createElement("button");

            renameButton.type = "button";
            renameButton.className = "conversation-action";
            renameButton.textContent = "✎";
            renameButton.title = "تغییر نام گفتگو";

            renameButton.addEventListener("click", () => {
                renameConversation(conversation);
            });

            const deleteButton = document.createElement("button");

            deleteButton.type = "button";
            deleteButton.className = "conversation-action delete";
            deleteButton.textContent = "×";
            deleteButton.title = "حذف گفتگو";

            deleteButton.addEventListener("click", () => {
                deleteConversation(conversation);
            });

            actions.append(renameButton, deleteButton);
            item.append(selectButton, actions);

            elements.conversationList.appendChild(item);
        });
    }

    /* =========================================
       LOAD CONVERSATIONS
    ========================================= */

    async function loadConversations() {
        if (!elements.conversationList) return;

        try {
            const data = await apiRequest("/assistant/conversations");

            conversations = Array.isArray(data.conversations)
                ? data.conversations
                : [];

            renderConversations();

            if (activeConversationId) {
                const stillExists = conversations.some(
                    conversation =>
                        String(conversation.id) ===
                        String(activeConversationId)
                );

                if (!stillExists) {
                    activeConversationId = null;
                }
            }

            if (!activeConversationId && conversations.length > 0) {
                await selectConversation(conversations[0].id);
            }

            if (conversations.length === 0) {
                showMessagePlaceholder(
                    "برای شروع، روی «چت جدید» کلیک کن."
                );
            }

        } catch (error) {
            console.error("Load conversations error:", error);

            elements.conversationList.innerHTML = `
                <div class="conversation-empty">
                    بارگذاری گفتگوها ناموفق بود.
                </div>
            `;

            showMessagePlaceholder(
                "ارتباط با سرور برقرار نشد."
            );
        }
    }

    /* =========================================
       CREATE NEW CONVERSATION
    ========================================= */

    async function createConversation() {
        if (isLoading) return;

        isLoading = true;

        if (elements.newConversation) {
            elements.newConversation.disabled = true;
        }

        try {
            const data = await apiRequest(
                "/assistant/conversations",
                {
                    method: "POST",
                    body: JSON.stringify({
                        title: "چت جدید"
                    })
                }
            );

            const conversation = data.conversation;

            if (!conversation || !conversation.id) {
                throw new Error("سرور اطلاعات گفتگوی جدید را برنگرداند.");
            }

            activeConversationId = conversation.id;

            await loadConversations();
            await selectConversation(conversation.id);

            if (elements.input) {
                elements.input.focus();
            }

        } catch (error) {
            console.error("Create conversation error:", error);
            alert(error.message || "ساخت گفتگوی جدید انجام نشد.");
        } finally {
            isLoading = false;

            if (elements.newConversation) {
                elements.newConversation.disabled = false;
            }
        }
    }

    /* =========================================
       SELECT CONVERSATION
    ========================================= */

    async function selectConversation(id) {
        if (!id) return;

        activeConversationId = id;
        renderConversations();

        showMessagePlaceholder("در حال بارگذاری پیام‌ها...");

        try {
            const data = await apiRequest(
                `/assistant/conversations/${encodeURIComponent(id)}/messages`
            );

            clearMessages();

            const messages = Array.isArray(data.messages)
                ? data.messages
                : [];

            if (messages.length === 0) {
                showMessagePlaceholder(
                    "این گفتگو هنوز پیامی ندارد. اولین پیام را ارسال کن."
                );
                return;
            }

            messages.forEach(message => {
                const role = message.role || message.sender || "assistant";

                const content =
                    message.content ??
                    message.message ??
                    message.text ??
                    "";

                if (content) {
                    addMessage(
                        role === "user" ? "user" : "assistant",
                        content
                    );
                }
            });

        } catch (error) {
            console.error("Select conversation error:", error);

            showMessagePlaceholder(
                error.message || "بارگذاری پیام‌ها ناموفق بود."
            );
        }
    }

    /* =========================================
       RENAME CONVERSATION
    ========================================= */

    async function renameConversation(conversation) {
        const currentTitle = conversation.title || "چت جدید";

        const newTitle = prompt(
            "نام جدید گفتگو را وارد کن:",
            currentTitle
        );

        if (newTitle === null) return;

        const title = newTitle.trim();

        if (!title) {
            alert("نام گفتگو نمی‌تواند خالی باشد.");
            return;
        }

        try {
            await apiRequest(
                `/assistant/conversations/${encodeURIComponent(conversation.id)}`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ title })
                }
            );

            await loadConversations();

        } catch (error) {
            console.error("Rename conversation error:", error);
            alert(error.message || "تغییر نام گفتگو ناموفق بود.");
        }
    }

    /* =========================================
       DELETE CONVERSATION
    ========================================= */

    async function deleteConversation(conversation) {
        const confirmed = confirm(
            `آیا از حذف گفتگوی «${conversation.title || "چت جدید"}» مطمئنی؟\nتمام پیام‌های این گفتگو نیز حذف خواهند شد.`
        );

        if (!confirmed) return;

        try {
            await apiRequest(
                `/assistant/conversations/${encodeURIComponent(conversation.id)}`,
                {
                    method: "DELETE"
                }
            );

            if (
                String(activeConversationId) ===
                String(conversation.id)
            ) {
                activeConversationId = null;
                clearMessages();
            }

            await loadConversations();

        } catch (error) {
            console.error("Delete conversation error:", error);
            alert(error.message || "حذف گفتگو ناموفق بود.");
        }
    }

    /* =========================================
       SEND MESSAGE
    ========================================= */

    async function sendMessage() {
        if (isSending || !elements.input) return;

        const message = elements.input.value.trim();

        if (!message) return;

        if (!activeConversationId) {
            await createConversation();

            if (!activeConversationId) return;
        }

        isSending = true;

        elements.input.value = "";
        elements.input.disabled = true;

        if (elements.send) {
            elements.send.disabled = true;
        }

        const placeholder = elements.messages.querySelector(
            ".conversation-empty"
        );

        if (placeholder) {
            placeholder.remove();
        }

        addMessage("user", message);
        showTyping();

        try {
            const data = await apiRequest("/assistant", {
                method: "POST",
                body: JSON.stringify({
                    message,
                    conversationId: activeConversationId
                })
            });

            removeTyping();

            const reply =
                data.reply ??
                data.answer ??
                data.response ??
                data.message ??
                data.assistantMessage?.content ??
                data.assistantMessage ??
                "";

            if (typeof reply === "string" && reply.trim()) {
                addMessage("assistant", reply);
            } else {
                addMessage(
                    "assistant",
                    "پاسخی از سرور دریافت نشد. لطفاً دوباره تلاش کن."
                );
            }

            await loadConversations();

        } catch (error) {
            removeTyping();

            console.error("Send message error:", error);

            addMessage(
                "assistant",
                `خطا در ارسال پیام: ${error.message}`
            );

        } finally {
            isSending = false;
            elements.input.disabled = false;

            if (elements.send) {
                elements.send.disabled = false;
            }

            elements.input.focus();
        }
    }

    /* =========================================
       EVENT LISTENERS
    ========================================= */

    function bindEvents() {
        elements.newConversation?.addEventListener(
            "click",
            createConversation
        );

        elements.send?.addEventListener(
            "click",
            sendMessage
        );

        elements.input?.addEventListener("keydown", event => {
            if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                sendMessage();
            }
        });
    }

    /* =========================================
       INITIALIZATION
    ========================================= */

    async function init() {
        if (
            !elements.messages ||
            !elements.input ||
            !elements.send ||
            !elements.conversationList
        ) {
            console.error(
                "NEXORA Assistant: Required HTML elements were not found."
            );
            return;
        }

        bindEvents();
        await loadConversations();
    }

    init();

})();
