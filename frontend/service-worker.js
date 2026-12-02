
"use strict";

/* =================================
   NEXORA - SERVICE WORKER
   PWA + OFFLINE CACHE + WEB PUSH
================================= */

const CACHE_NAME = "nexora-v7";

const FILES_TO_CACHE = [

    /* PAGES */
    "./pages/index.html",
    "./pages/login.html",
    "./pages/register.html",
    "./pages/dashboard.html",
    "./pages/assistant.html",
    "./pages/tasks.html",
    "./pages/calendar.html",
    "./pages/notes.html",
    "./pages/settings.html",
    "./pages/reminders.html",

    /* MAIN CSS */
    "./css/main.css",
    "./css/responsive.css",
    "./css/components.css",
    "./css/themes.css",

    /* MAIN JAVASCRIPT */
    "./js/app.js",
    "./js/auth.js",
    "./js/components.js",
    "./js/translations.js",
    "./js/dashboard.js",
    "./js/assistant.js",
    "./js/tasks.js",
    "./js/calendar.js",
    "./js/notes.js",
    "./js/settings.js",
    "./js/reminders.js",

    /* HEADER COMPONENT */
    "./components/header/header.html",
    "./components/header/header.css",
    "./components/header/header.js",

    /* SIDEBAR COMPONENT */
    "./components/sidebar/sidebar.html",
    "./components/sidebar/sidebar.css",
    "./components/sidebar/sidebar.js",

    /* FOOTER COMPONENT */
    "./components/footer/footer.html",
    "./components/footer/footer.css",
    "./components/footer/footer.js",

    /* ICONS */
    "./assets/icons/icon-192.png",
    "./assets/icons/icon-512.png",

    /* MANIFEST */
    "./manifest.json"
];


/* =================================
   INSTALL
================================= */

self.addEventListener("install", event => {

    event.waitUntil(

        caches.open(CACHE_NAME)

            .then(cache => {
                return cache.addAll(FILES_TO_CACHE);
            })

            .then(() => {
                return self.skipWaiting();
            })

    );

});


/* =================================
   ACTIVATE
================================= */

self.addEventListener("activate", event => {

    event.waitUntil(

        caches.keys()

            .then(cacheNames => {

                return Promise.all(

                    cacheNames

                        .filter(name =>
                            name.startsWith("nexora-") &&
                            name !== CACHE_NAME
                        )

                        .map(name => {
                            return caches.delete(name);
                        })

                );

            })

            .then(() => {
                return self.clients.claim();
            })

    );

});


/* =================================
   FETCH
   NETWORK FIRST FOR PAGES,
   SCRIPTS AND COMPONENTS
================================= */

self.addEventListener("fetch", event => {

    const request = event.request;

    if (request.method !== "GET") {
        return;
    }

    const url = new URL(request.url);

    if (url.origin !== self.location.origin) {
        return;
    }

    const isComponent =
        url.pathname.includes("/components/");

    const isPageOrScript =
        request.mode === "navigate" ||
        request.destination === "script" ||
        isComponent;


    /* NETWORK FIRST */

    if (isPageOrScript) {

        event.respondWith(

            fetch(request)

                .then(response => {

                    if (
                        response &&
                        response.status === 200 &&
                        response.type === "basic"
                    ) {

                        const responseCopy = response.clone();

                        caches.open(CACHE_NAME)
                            .then(cache => {
                                cache.put(request, responseCopy);
                            });

                    }

                    return response;

                })

                .catch(async () => {

                    const cachedResponse =
                        await caches.match(request);

                    if (cachedResponse) {
                        return cachedResponse;
                    }

                    if (request.mode === "navigate") {

                        const fallback =
                            await caches.match("./pages/index.html");

                        if (fallback) {
                            return fallback;
                        }

                    }

                    return new Response(
                        "اتصال اینترنت برقرار نیست.",
                        {
                            status: 503,
                            headers: {
                                "Content-Type":
                                    "text/plain; charset=utf-8"
                            }
                        }
                    );

                })

        );

        return;
    }


    /* CACHE FIRST FOR OTHER FILES */

    event.respondWith(

        caches.match(request)

            .then(cachedResponse => {

                if (cachedResponse) {
                    return cachedResponse;
                }

                return fetch(request)

                    .then(response => {

                        if (
                            response &&
                            response.status === 200 &&
                            response.type === "basic"
                        ) {

                            const responseCopy = response.clone();

                            caches.open(CACHE_NAME)
                                .then(cache => {
                                    cache.put(request, responseCopy);
                                });

                        }

                        return response;

                    });

            })

            .catch(() => {

                return new Response(
                    "اتصال اینترنت برقرار نیست.",
                    {
                        status: 503,
                        headers: {
                            "Content-Type":
                                "text/plain; charset=utf-8"
                        }
                    }
                );

            })

    );

});


/* =================================
   PUSH NOTIFICATION
================================= */

self.addEventListener("push", event => {

    event.waitUntil(

        (async () => {

            let payload = {};

            try {

                if (event.data) {
                    payload = event.data.json();
                }

            } catch (error) {

                payload = {
                    body: event.data
                        ? event.data.text()
                        : "زمان یادآور شما رسیده است."
                };

            }


            const title =
                typeof payload.title === "string" &&
                payload.title.trim()

                    ? payload.title

                    : "یادآور NEXORA";


            const body =
                typeof payload.body === "string" &&
                payload.body.trim()

                    ? payload.body

                    : "زمان یادآور شما رسیده است.";


            const notificationUrl = new URL(
                "./pages/reminders.html",
                self.registration.scope
            ).href;


            const options = {

                body,

                icon: new URL(
                    "./assets/icons/icon-192.png",
                    self.registration.scope
                ).href,

                badge: new URL(
                    "./assets/icons/icon-192.png",
                    self.registration.scope
                ).href,

                dir: "rtl",

                lang: "fa",

                tag: payload.tag || "nexora-reminder",

                renotify: false,

                data: {

                    url: notificationUrl,

                    reminderId:
                        payload.reminderId || null

                }

            };


            await self.registration.showNotification(
                title,
                options
            );

        })()

    );

});


/* =================================
   NOTIFICATION CLICK
================================= */

self.addEventListener("notificationclick", event => {

    event.notification.close();

    event.waitUntil(

        (async () => {

            const defaultUrl = new URL(
                "./pages/reminders.html",
                self.registration.scope
            ).href;

            let targetUrl = defaultUrl;


            if (
                event.notification.data &&
                typeof event.notification.data.url === "string"
            ) {

                try {

                    const parsedUrl = new URL(
                        event.notification.data.url
                    );

                    if (parsedUrl.origin === self.location.origin) {
                        targetUrl = parsedUrl.href;
                    }

                } catch (error) {

                    targetUrl = defaultUrl;

                }

            }


            const windows = await self.clients.matchAll({

                type: "window",

                includeUncontrolled: true

            });


            for (const client of windows) {

                if ("focus" in client) {

                    await client.navigate(targetUrl);

                    return client.focus();

                }

            }


            if (self.clients.openWindow) {

                return self.clients.openWindow(targetUrl);

            }

        })()

    );

});


/* =================================
   NOTIFICATION CLOSE
================================= */

self.addEventListener("notificationclose", event => {

    console.log(
        "NEXORA notification closed:",
        event.notification.tag
    );

});


/* =================================
   SERVICE WORKER READY
================================= */

console.log("NEXORA Service Worker v7 is running successfully.");
