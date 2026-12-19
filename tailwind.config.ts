import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        red: { 50: "#fff1f2", 100: "#ffe4e6", 200: "#fecdd3", 300: "#fda4af", 400: "#fb7185", 500: "#ef3340", 600: "#E0000B", 700: "#be0009", 800: "#9f0008", 900: "#810007" },
        brand: {
          50: "#fef2f2",
          100: "#fee2e2",
          500: "#ef4444",
          600: "#E0000B",
          700: "#b91c1c",
          800: "#991b1b",
          900: "#7f1d1d",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Inter", "sans-serif"],
      },
      boxShadow: {
        subtle: "0 1px 3px 0 rgb(0 0 0 / 0.05), 0 1px 2px -1px rgb(0 0 0 / 0.05)",
        card: "0 4px 20px -2px rgba(0, 0, 0, 0.05)",
        elevated: "0 10px 30px -5px rgba(0, 0, 0, 0.08)",
      },
      keyframes: {
        "login-fade-up": {
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "login-float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-4px)" },
        },
        "login-shake": {
          "0%, 100%": { transform: "translateX(0)" },
          "20%, 60%": { transform: "translateX(-5px)" },
          "40%, 80%": { transform: "translateX(5px)" },
        },
      },
      animation: {
        "login-fade-up-1": "login-fade-up 220ms cubic-bezier(0.2, 0.7, 0.2, 1) both",
        "login-fade-up-2": "login-fade-up 240ms cubic-bezier(0.2, 0.7, 0.2, 1) 60ms both",
        "login-fade-up-3": "login-fade-up 240ms cubic-bezier(0.2, 0.7, 0.2, 1) 120ms both",
        "login-float": "login-float 6s ease-in-out infinite",
        "login-float-delayed": "login-float 6s ease-in-out 1.2s infinite",
        "login-shake": "login-shake 320ms cubic-bezier(0.36, 0.07, 0.19, 0.97)",
      },
    },
  },
  plugins: [],
};
export default config;
