
"use strict";

/* =================================
   NEXORA - SIDEBAR SYSTEM
================================= */

(function () {

    const MOBILE_BREAKPOINT = 700;

    let initialized = false;

    function getSidebar() {
        return document.querySelector("#nexoraSidebar");
    }

    function getSidebarWrapper(sidebar) {
        return sidebar
            ? sidebar.closest("[data-component='sidebar']")
            : null;
    }

    function getOverlay() {
        let overlay = document.querySelector(".sidebar-overlay");

        if (!overlay) {
            overlay = document.createElement("div");
            overlay.className = "sidebar-overlay";
            overlay.setAttribute("aria-hidden", "true");

            document.body.appendChild(overlay);
        }

        return overlay;
    }

    function isMobile() {
        return window.innerWidth <= MOBILE_BREAKPOINT;
    }

    function setExpanded(button, expanded) {
        if (!button) return;

        button.setAttribute(
            "aria-expanded",
            String(expanded)
        );
    }

    function openMobileSidebar() {

        if (!isMobile()) return;

        const sidebar = getSidebar();

        if (!sidebar) return;

        const wrapper = getSidebarWrapper(sidebar);
        const overlay = getOverlay();

        if (wrapper) {
            wrapper.style.setProperty(
                "display",
                "block",
                "important"
            );
        }

        sidebar.style.setProperty(
            "display",
            "flex",
            "important"
        );

        sidebar.classList.add("mobile-open");

        overlay.classList.add("active");

        document.body.classList.add("sidebar-open");

        setExpanded(
            document.querySelector("[data-mobile-menu-open]"),
            true
        );

        setExpanded(
            document.querySelector("[data-sidebar-toggle]"),
            true
        );
    }

    function closeMobileSidebar() {

        const sidebar = getSidebar();

        const wrapper = getSidebarWrapper(sidebar);
        const overlay = document.querySelector(".sidebar-overlay");

        if (sidebar) {
            sidebar.classList.remove("mobile-open");

            sidebar.style.removeProperty("display");
        }

        if (wrapper) {
            wrapper.style.removeProperty("display");
        }

        if (overlay) {
            overlay.classList.remove("active");
        }

        document.body.classList.remove("sidebar-open");

        setExpanded(
            document.querySelector("[data-mobile-menu-open]"),
            false
        );

        setExpanded(
            document.querySelector("[data-sidebar-toggle]"),
            false
        );
    }

    function toggleSidebar() {

        if (isMobile()) {

            const sidebar = getSidebar();

            if (!sidebar) return;

            if (sidebar.classList.contains("mobile-open")) {
                closeMobileSidebar();
            } else {
                openMobileSidebar();
            }

            return;
        }

        const sidebar = getSidebar();
        const button = document.querySelector("[data-sidebar-toggle]");

        if (!sidebar) return;

        const collapsed = sidebar.classList.toggle("is-collapsed");

        setExpanded(button, !collapsed);
    }

    function setActiveSidebarLink() {

        const currentPage = window.location.pathname
            .split("/")
            .pop();

        const links = document.querySelectorAll(
            ".sidebar-nav a, .sidebar-menu a"
        );

        links.forEach(link => {

            const href = link.getAttribute("href");

            if (!href) return;

            const linkPage = href.split("/").pop();

            if (linkPage === currentPage) {

                link.classList.add("active");

                link.setAttribute(
                    "aria-current",
                    "page"
                );

            } else {

                link.classList.remove("active");

                link.removeAttribute("aria-current");
            }
        });
    }

    function initializeSidebarEvents() {

        if (initialized) return;

        initialized = true;

        document.addEventListener("click", function (event) {

            const openButton = event.target.closest(
                "[data-mobile-menu-open]"
            );

            const sidebarButton = event.target.closest(
                "[data-sidebar-toggle]"
            );

            const overlay = event.target.closest(
                ".sidebar-overlay"
            );

            const sidebarLink = event.target.closest(
                ".sidebar-nav a"
            );

            if (openButton || sidebarButton) {

                event.preventDefault();

                toggleSidebar();

                return;
            }

            if (overlay || sidebarLink) {

                closeMobileSidebar();

                return;
            }
        });

        document.addEventListener("keydown", function (event) {

            if (event.key === "Escape") {
                closeMobileSidebar();
            }
        });

        window.addEventListener("resize", function () {

            if (!isMobile()) {
                closeMobileSidebar();
            }
        });
    }

    function initializeSidebar() {

        initializeSidebarEvents();

        setActiveSidebarLink();

        getOverlay();
    }

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            initializeSidebar
        );

    } else {

        initializeSidebar();
    }

    window.initializeNexoraSidebar = initializeSidebar;

})();
