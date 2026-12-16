import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",

        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },

        critical: {
          DEFAULT: "#dc2626",
          foreground: "#fef2f2",
          bg: "rgba(220, 38, 38, 0.1)",
          border: "rgba(220, 38, 38, 0.3)",
        },
        high: {
          DEFAULT: "#ea580c",
          foreground: "#fff7ed",
          bg: "rgba(234, 88, 12, 0.1)",
          border: "rgba(234, 88, 12, 0.3)",
        },
        medium: {
          DEFAULT: "#d97706",
          foreground: "#fffbeb",
          bg: "rgba(217, 119, 6, 0.1)",
          border: "rgba(217, 119, 6, 0.3)",
        },
        low: {
          DEFAULT: "#0284c7",
          foreground: "#f0f9ff",
          bg: "rgba(2, 132, 199, 0.1)",
          border: "rgba(2, 132, 199, 0.3)",
        },
        info: {
          DEFAULT: "#64748b",
          foreground: "#f8fafc",
          bg: "rgba(100, 116, 139, 0.1)",
          border: "rgba(100, 116, 139, 0.3)",
        },

        safe: {
          DEFAULT: "#16a34a",
          foreground: "#f0fdf4",
          bg: "rgba(22, 163, 74, 0.1)",
          border: "rgba(22, 163, 74, 0.3)",
        },
        suspicious: {
          DEFAULT: "#eab308",
          foreground: "#fefce8",
          bg: "rgba(234, 179, 8, 0.1)",
          border: "rgba(234, 179, 8, 0.3)",
        },
        malicious: {
          DEFAULT: "#dc2626",
          foreground: "#fef2f2",
          bg: "rgba(220, 38, 38, 0.1)",
          border: "rgba(220, 38, 38, 0.3)",
        },
      },

      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },

      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Menlo", "Monaco", "monospace"],
      },

      fontSize: {
        "2xs": ["0.625rem", { lineHeight: "0.875rem" }],
      },

      spacing: {
        "18": "4.5rem",
        "88": "22rem",
        "112": "28rem",
        "128": "32rem",
      },

      maxWidth: {
        "8xl": "88rem",
        "9xl": "96rem",
      },

      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "fade-out": {
          from: { opacity: "1" },
          to: { opacity: "0" },
        },
        "slide-up": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-down": {
          from: { opacity: "0", transform: "translateY(-8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-right": {
          from: { transform: "translateX(100%)" },
          to: { transform: "translateX(0)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "pulse-ring": {
          "0%": { transform: "scale(0.8)", opacity: "1" },
          "100%": { transform: "scale(2)", opacity: "0" },
        },
      },

      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.3s ease-in",
        "fade-out": "fade-out 0.2s ease-out",
        "slide-up": "slide-up 0.4s ease-out",
        "slide-down": "slide-down 0.3s ease-out",
        "slide-in-right": "slide-in-right 0.3s ease-out",
        "scale-in": "scale-in 0.2s ease-out",
        shimmer: "shimmer 2s infinite",
        "pulse-ring": "pulse-ring 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite",
      },

      backgroundImage: {
        "grid-pattern":
          "linear-gradient(to right, hsl(var(--border)) 1px, transparent 1px), linear-gradient(to bottom, hsl(var(--border)) 1px, transparent 1px)",
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
      },

      backgroundSize: {
        grid: "32px 32px",
      },

      boxShadow: {
        glow: "0 0 20px -5px hsl(var(--primary) / 0.5)",
        "glow-critical": "0 0 20px -5px rgba(220, 38, 38, 0.5)",
        "glow-safe": "0 0 20px -5px rgba(22, 163, 74, 0.5)",
      },
    },
  },
  plugins: [animate],
};

export default config;