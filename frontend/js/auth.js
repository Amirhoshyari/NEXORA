
"use strict";

/* =================================
   NEXORA - AUTHENTICATION
================================= */

const API_URL = "https://nexora-api-euod.onrender.com/api";

/* =================================
   USER SESSION
================================= */

// ذخیره نشست کاربر
function saveUserSession(token, user) {
    try {
        localStorage.setItem("nexora-token", token);
        localStorage.setItem("nexora-user", JSON.stringify(user));
    } catch (error) {
        console.error("Session storage error:", error);
        throw new Error("ذخیره اطلاعات ورود امکان‌پذیر نیست.");
    }
}

// دریافت توکن
function getAuthToken() {
    try {
        return localStorage.getItem("nexora-token");
    } catch {
        return null;
    }
}

// دریافت اطلاعات کاربر
function getCurrentUser() {
    try {
        return JSON.parse(
            localStorage.getItem("nexora-user") || "null"
        );
    } catch {
        return null;
    }
}

// بررسی ورود
function isLoggedIn() {
    return Boolean(getAuthToken() && getCurrentUser());
}

/* =================================
   INPUT VALIDATION
================================= */

function validateAuthInput(email, password) {
    if (!email || !password) {
        throw new Error("لطفاً ایمیل و رمز عبور را وارد کن.");
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
        throw new Error("فرمت ایمیل صحیح نیست.");
    }

    if (password.length < 8) {
        throw new Error("رمز عبور باید حداقل ۸ کاراکتر باشد.");
    }
}

/* =================================
   API REQUEST
================================= */

async function sendAuthRequest(endpoint, body) {
    let response;

    try {
        response = await fetch(`${API_URL}/${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(body)
        });
    } catch (error) {
        throw new Error(
            "ارتباط با سرور برقرار نشد. مطمئن شو بک‌اند اجراست."
        );
    }

    let data;

    try {
        data = await response.json();
    } catch {
        throw new Error("پاسخ سرور معتبر نیست.");
    }

    if (!response.ok) {
        throw new Error(
            data.message || "عملیات با خطا مواجه شد."
        );
    }

    if (data.token && data.user) {
        saveUserSession(data.token, data.user);
    } else {
        throw new Error("اطلاعات دریافتی از سرور ناقص است.");
    }

    return data;
}

/* =================================
   REGISTER
================================= */

async function registerUser(fullName, email, password) {
    if (!fullName || !fullName.trim()) {
        throw new Error("لطفاً نام کامل را وارد کن.");
    }

    validateAuthInput(email, password);

    return await sendAuthRequest("register", {
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password
    });
}

/* =================================
   LOGIN
================================= */

async function loginUser(email, password) {
    validateAuthInput(email, password);

    return await sendAuthRequest("login", {
        email: email.trim().toLowerCase(),
        password
    });
}

/* =================================
   LOGOUT
================================= */

function logoutUser() {
    try {
        localStorage.removeItem("nexora-token");
        localStorage.removeItem("nexora-user");
    } catch (error) {
        console.error("Logout storage error:", error);
    }

    // انتقال به صفحه ورود
    window.location.href = "./login.html";
}

/* =================================
   AUTHORIZATION HEADERS
================================= */

function getAuthHeaders() {
    const token = getAuthToken();

    return {
        "Content-Type": "application/json",
        ...(token ? {
            Authorization: `Bearer ${token}`
        } : {})
    };
}

/* =================================
   FORM MESSAGE HELPER
================================= */

function showAuthFormMessage(element, message, type = "error") {
    if (!element) return;

    element.textContent = message;

    element.style.color =
        type === "success" ? "#22c55e" : "#ef4444";
}

/* =================================
   LOGOUT BUTTON
   EVENT DELEGATION
================================= */

document.addEventListener("click", event => {

    const button = event.target.closest("[data-logout]");

    if (!button) return;

    event.preventDefault();

    const confirmed = window.confirm(
        "آیا مطمئنی می‌خواهی از حساب خارج شوی؟"
    );

    if (confirmed) {
        logoutUser();
    }

});

/* =================================
   REGISTER AND LOGIN FORMS
================================= */

document.addEventListener("DOMContentLoaded", () => {

    /* REGISTER FORM */

    const registerForm = document.getElementById("registerForm");

    if (registerForm) {
        registerForm.addEventListener("submit", async event => {
            event.preventDefault();

            const fullName =
                document.getElementById("registerFullName").value.trim();

            const email =
                document.getElementById("registerEmail").value.trim();

            const password =
                document.getElementById("registerPassword").value;

            const confirmPassword =
                document.getElementById("registerConfirmPassword").value;

            const message =
                document.getElementById("registerMessage");

            const button =
                registerForm.querySelector("button[type='submit']");

            if (password !== confirmPassword) {
                showAuthFormMessage(
                    message,
                    "رمزهای عبور یکسان نیستند."
                );
                return;
            }

            button.disabled = true;
            button.textContent = "در حال ثبت‌نام...";

            try {
                const result = await registerUser(
                    fullName,
                    email,
                    password
                );

                showAuthFormMessage(
                    message,
                    result.message || "ثبت‌نام موفق بود.",
                    "success"
                );

                window.location.href = "./dashboard.html";

            } catch (error) {
                showAuthFormMessage(message, error.message);

                button.disabled = false;
                button.textContent = "ایجاد حساب کاربری";
            }
        });
    }

    /* LOGIN FORM */

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async event => {
            event.preventDefault();

            const email =
                document.getElementById("loginEmail").value.trim();

            const password =
                document.getElementById("loginPassword").value;

            const message =
                document.getElementById("loginMessage");

            const button =
                loginForm.querySelector("button[type='submit']");

            button.disabled = true;
            button.textContent = "در حال ورود...";

            try {
                const result = await loginUser(email, password);

                showAuthFormMessage(
                    message,
                    result.message || "ورود موفق بود.",
                    "success"
                );

                window.location.href = "./dashboard.html";

            } catch (error) {
                showAuthFormMessage(message, error.message);

                button.disabled = false;
                button.textContent = "ورود به حساب";
            }
        });
    }

});
