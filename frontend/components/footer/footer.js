
function initializeFooter() {
    updateFooterYear();
}

function updateFooterYear() {
    const yearElement = document.querySelector("[data-footer-year]");

    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
}

// اجرا حتی اگر فوتر بعد از بارگذاری صفحه وارد شود
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeFooter);
} else {
    initializeFooter();
}
