import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
    "./data/**/*.{ts,tsx}",
    "./projects/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // --- course palette (editorial paper / ink / teal) ---
        paper: "#fbfbf9",
        ink: "#12161c",
        mute: "#5f6875",
        faint: "#98a0ab",
        line: "#e7e6e0",
        warm: { DEFAULT: "#b4532a", soft: "#fbf0ea" },
        code: "#11161d",
        // --- legacy shadcn-style tokens, kept for the studio pages ---
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        // Scientific computing palette - calm, precise, professional
        // Legacy ramps re-pointed at the course palette: the studio pages were
        // written against blue-*/gray-* before the merge.
        blue: {
          50: "#eef6f6",
          100: "#d7eaea",
          200: "#b0d5d6",
          300: "#7fb9bb",
          400: "#4c9a9d",
          500: "#1f7c81",
          600: "#0b5d63",
          700: "#084a4f",
          800: "#063b3f",
          900: "#052f33",
          950: "#021a1c",
        },
        navy: {
          50: "#f0f4ff",
          100: "#dbe4ff",
          200: "#bac8ff",
          300: "#91a7ff",
          400: "#748ffc",
          500: "#5c7cfa",
          600: "#4c6ef5",
          700: "#1d3461",
          800: "#1a2f56",
          900: "#0f1e3d",
          950: "#080f20",
        },
        graphite: {
          50: "#fbfbf9",
          100: "#f1f3f5",
          200: "#e9ecef",
          300: "#dee2e6",
          400: "#ced4da",
          500: "#adb5bd",
          600: "#868e96",
          700: "#495057",
          800: "#343a40",
          900: "#212529",
          950: "#0d0f10",
        },
        accent: {
          DEFAULT: "#0b5d63",
          soft: "#e8f2f2",
          light: "#12767d",
          dark: "#084a4f",
        },
        success: "#16a34a",
        warning: "#d97706",
        error: "#dc2626",
        info: "#0284c7",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["Fraunces", "Georgia", "Cambria", "serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
        display: ["Inter", "system-ui", "sans-serif"],
      },
      fontSize: {
        "2xs": "0.625rem",
      },
      spacing: {
        "18": "4.5rem",
        "88": "22rem",
        "112": "28rem",
        "128": "32rem",
      },
      animation: {
        "fade-in": "fadeIn 0.2s ease-in-out",
        "slide-in": "slideIn 0.3s ease-out",
        "pulse-soft": "pulseSoft 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideIn: {
          "0%": { transform: "translateX(-10px)", opacity: "0" },
          "100%": { transform: "translateX(0)", opacity: "1" },
        },
        pulseSoft: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.6" },
        },
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "grid-pattern":
          "linear-gradient(rgba(0,0,0,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.05) 1px, transparent 1px)",
      },
    },
  },
  plugins: [],
};

export default config;
