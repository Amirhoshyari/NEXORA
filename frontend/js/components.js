
"use strict";

/* =================================
   NEXORA - SHARED COMPONENTS
================================= */

// جلوگیری از بارگذاری چندباره
let nexoraComponentsLoaded = false;

// اجرای مطمئن بارگذاری کامپوننت‌ها
function initializeNexoraComponents() {

    if (nexoraComponentsLoaded) return;

    nexoraComponentsLoaded = true;

    loadSharedComponents();
}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeNexoraComponents,
        { once: true }
    );

} else {

    initializeNexoraComponents();

}

/* =================================
   COMPONENT CONFIGURATION
================================= */

const NEXORA_COMPONENTS = [
    {
        selector: "[data-component='header']",
        html: "../components/header/header.html",
        css: "../components/header/header.css",
        js: "../components/header/header.js"
    },
    {
        selector: "[data-component='sidebar']",
        html: "../components/sidebar/sidebar.html",
        css: "../components/sidebar/sidebar.css",
        js: "../components/sidebar/sidebar.js"
    },
    {
        selector: "[data-component='footer']",
        html: "../components/footer/footer.html",
        css: "../components/footer/footer.css",
        js: "../components/footer/footer.js"
    }
];

/* =================================
   LOAD ALL COMPONENTS
================================= */

async function loadSharedComponents() {

    for (const component of NEXORA_COMPONENTS) {
        await loadComponent(component);
    }

    applySavedLanguage();

    // اعلام پایان بارگذاری کامپوننت‌ها
    document.dispatchEvent(
        new CustomEvent("nexora:components-loaded")
    );

    console.log("NEXORA components loaded successfully.");
}

/* =================================
   LOAD SINGLE COMPONENT
================================= */

async function loadComponent(component) {

    const container = document.querySelector(component.selector);

    if (!container) return;

    try {

        const response = await fetch(component.html);

        if (!response.ok) {
            throw new Error(`HTML not found: ${component.html}`);
        }

        container.innerHTML = await response.text();

        if (component.css) {
            await loadComponentCSS(component.css);
        }

        if (component.js) {
            try {
                await loadComponentJS(component.js);
            } catch (error) {
                console.warn(
                    "Optional component JS unavailable:",
                    error
                );
            }
        }

    } catch (error) {

        console.error("Component loading error:", error);

        container.textContent = getComponentErrorMessage();
    }
}

/* =================================
   LOAD CSS
================================= */

function loadComponentCSS(path) {

    return new Promise((resolve, reject) => {

        const existing = [...document.querySelectorAll("link")].find(
            link => link.getAttribute("href") === path
        );

        if (existing) {
            resolve();
            return;
        }

        const stylesheet = document.createElement("link");

        stylesheet.rel = "stylesheet";
        stylesheet.href = path;

        stylesheet.onload = resolve;

        stylesheet.onerror = () => {
            stylesheet.remove();

            reject(
                new Error(`CSS loading failed: ${path}`)
            );
        };

        document.head.appendChild(stylesheet);
    });
}

/* =================================
   LOAD JAVASCRIPT
================================= */

function loadComponentJS(path) {

    return new Promise((resolve, reject) => {

        const existing = [...document.querySelectorAll("script[src]")].find(
            script => script.getAttribute("src") === path
        );

        if (existing) {
            resolve();
            return;
        }

        const script = document.createElement("script");

        script.src = path;
        script.async = false;

        script.onload = resolve;

        script.onerror = () => {

            script.remove();

            reject(
                new Error(`JS loading failed: ${path}`)
            );
        };

        document.body.appendChild(script);
    });
}

/* =================================
   APPLY SAVED LANGUAGE
================================= */

function applySavedLanguage() {

    let language = "fa";

    try {

        language =
            localStorage.getItem("nexora-language") || "fa";

    } catch (error) {

        console.warn("Language storage unavailable.");

    }

    if (!["fa", "en"].includes(language)) {
        language = "fa";
    }

    if (typeof applyNexoraLanguage === "function") {
        applyNexoraLanguage(language);
    }

    document.documentElement.lang = language;

    document.documentElement.dir =
        language === "fa" ? "rtl" : "ltr";

    document.body.dir =
        document.documentElement.dir;
}

/* =================================
   ERROR MESSAGE
================================= */

function getComponentErrorMessage() {

    return document.documentElement.lang === "en"
        ? "This section could not be loaded."
        : "بارگذاری این بخش با مشکل مواجه شد.";
}
