
function initializeHeader() {
    setActiveHeaderLink();
}

function setActiveHeaderLink() {
    const currentPage = window.location.pathname.split("/").pop();

    const links = document.querySelectorAll(
        ".header-nav a, .header-settings"
    );

    links.forEach(link => {
        const linkPage = link.getAttribute("href").split("/").pop();

        if (linkPage === currentPage) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        } else {
            link.classList.remove("active");
            link.removeAttribute("aria-current");
        }
    });
}

// اجرا حتی اگر صفحه قبلاً بارگذاری شده باشد
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeHeader);
} else {
    initializeHeader();
}
