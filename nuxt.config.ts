import { fileURLToPath } from "node:url";
import { varlockVitePlugin } from "@varlock/vite-integration";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
    compatibilityDate: "2024-11-01",
    devtools: { enabled: true },
    extends: [
        ["github:DCC-BS/nuxt-layers/auth"],
        ["github:DCC-BS/nuxt-layers/backend_communication", { install: true }],
        ["github:DCC-BS/nuxt-layers/health_check", { install: true }],
        ["github:DCC-BS/nuxt-layers/logger"],
        ["github:DCC-BS/nuxt-layers/dcc-app-config"],
        process.env.USE_FEEDBACK !== "false"
            ? ["github:DCC-BS/nuxt-layers/feedback-control", { install: true }]
            : undefined,
    ],
    nitro: {
        externals: {
            inline: [/[\\/]\.c12[\\/]/],
        },
    },
    routeRules: {
        "/api/ping": {
            cors: true,
            headers: {
                "Cache-Control": "no-store",
                "Access-Control-Allow-Origin": "*",
                "Access-Control-Allow-Methods": "GET",
                "Access-Control-Allow-Headers":
                    "Origin, Content-Type, Accept, Authorization, X-Requested-With",
                "Access-Control-Allow-Credentials": "true",
            },
        },
        "/pdfjs/**": {
            headers: {
                // The pdf.js worker is a data: URL (opaque origin), so its
                // own fetches of the wasm decoders, cmaps and standard fonts
                // count as cross-origin and need CORS to pass.
                "Access-Control-Allow-Origin": "*",
            },
        },
    },
    alias: {
        "#shared": fileURLToPath(new URL("./shared", import.meta.url)),
    },
    app: {
        head: {
            titleTemplate: "AnonyMate",
            htmlAttrs: {
                lang: "de",
            },
            meta: [
                { charset: "utf-8" },
                {
                    name: "viewport",
                    content: "width=device-width, initial-scale=1",
                },
                {
                    name: "apple-mobile-web-app-title",
                    content: "AnonyMate",
                },
                { name: "application-name", content: "AnonyMate" },
            ],
            link: [
                { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
                {
                    rel: "icon",
                    type: "image/svg+xml",
                    href: "/favicon.svg",
                },
                {
                    rel: "icon",
                    type: "image/png",
                    sizes: "32x32",
                    href: "/favicon-32x32.png",
                },
                {
                    rel: "icon",
                    type: "image/png",
                    sizes: "16x16",
                    href: "/favicon-16x16.png",
                },
                {
                    rel: "apple-touch-icon",
                    sizes: "180x180",
                    href: "/apple-touch-icon.png",
                },
            ],
        },
    },
    ui: {
        colorMode: false,
    },
    icon: {
        clientBundle: {
            // The app and the DCC shared layers pick icons by string (e.g.
            // "i-lucide-files", "lucide:history"), which the default bundle
            // misses. Scan sources so every used icon ships in the bundle and
            // nothing falls back to a remote fetch at runtime. The default
            // glob omits plain .ts/.js, so icons named inside composables and
            // utils never made it into the bundle.
            scan: {
                // Keep the defaults and add the script/asset extensions the
                // app names icons from.
                globInclude: ["**/*.{vue,js,jsx,ts,tsx,md,mdc,mdx,yml,yaml}"],
            },
        },
    },
    modules: [
        "@nuxt/ui",
        "@nuxtjs/i18n",
        "@nuxtjs/mdc",
        "@dcc-bs/common-ui.bs.js",
        "@dcc-bs/event-system.bs.js",
        "@dcc-bs/dependency-injection.bs.js",
    ],
    typescript: {
        typeCheck: true,
        strict: true,
    },
    css: ["~/assets/css/main.css"],
    vite: {
        plugins: [varlockVitePlugin({ ssrInjectMode: "resolved-env" })],
        environments: {
            // Dexie's exports map resolves to its CJS build under plain Node,
            // so the built server crashes on `import { Dexie } from "dexie"`.
            // Bundling it into the server chunk sidesteps that resolution.
            ssr: { resolve: { noExternal: ["dexie"] } },
        },
        build: {
            sourcemap: process.env.NODE_ENV !== "production",
            cssMinify: "lightningcss",
            chunkSizeWarningLimit: 800,
        },
        server: {
            allowedHosts: true,
        },
    },
    runtimeConfig: {
        apiUrl: process.env.API_URL,
        feedback: {
            githubToken: process.env.FEEDBACK_GITHUB_TOKEN,
            project: "anony-mate-frontend",
            repoOwner: "DCC-BS",
            repo: "Feedback",
        },
        public: {
            useFeedback: process.env.USE_FEEDBACK !== "false",
            useDummyData: process.env.DUMMY,
            pollIntervalMs: Number(process.env.POLL_INTERVAL_MS) || 3000,
            documentRetentionDays:
                Number(process.env.DOCUMENT_RETENTION_DAYS) || 30,
            logger: {
                // Override at runtime with NUXT_PUBLIC_LOGGER_LOGLEVEL. Production
                // images default to info, so an unset runtime var is not debug.
                loglevel:
                    process.env.NODE_ENV === "production"
                        ? "info"
                        : process.env.LOG_LEVEL || "debug",
            },
        },
    },
    fonts: {
        providers: {
            bunny: false,
        },
    },
    i18n: {
        locales: [
            {
                code: "en",
                name: "English",
                file: "en.json",
            },
            {
                code: "de",
                name: "Deutsch",
                file: "de.json",
            },
        ],
        defaultLocale: "de",
        strategy: "no_prefix",
        detectBrowserLanguage: {
            useCookie: true,
            cookieKey: "i18n_redirected",
            redirectOn: "no prefix",
            alwaysRedirect: false,
        },
    },
});
