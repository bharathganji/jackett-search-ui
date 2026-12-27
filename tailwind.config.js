// tailwind.config.js

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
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
        "control-border": {
          DEFAULT: "hsl(var(--control-border))",
          destructive: "hsl(var(--control-border-destructive))",
          primary: "hsl(var(--control-border-primary))",
          success: "hsl(var(--control-border-success))",
          info: "hsl(var(--control-border-info))",
          warning: "hsl(var(--control-border-warning))",
        },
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
        badge: {
          info: {
            DEFAULT: "hsl(var(--badge-info))",
            foreground: "hsl(var(--badge-info-foreground))",
            border: "hsl(var(--badge-info-border))",
          },
          success: {
            DEFAULT: "hsl(var(--badge-success))",
            foreground: "hsl(var(--badge-success-foreground))",
          },
          "success-soft": {
            DEFAULT: "hsl(var(--badge-success-soft))",
            foreground: "hsl(var(--badge-success-soft-foreground))",
            border: "hsl(var(--badge-success-soft-border))",
          },
          warning: {
            DEFAULT: "hsl(var(--badge-warning))",
            foreground: "hsl(var(--badge-warning-foreground))",
          },
          "warning-soft": {
            DEFAULT: "hsl(var(--badge-warning-soft))",
            foreground: "hsl(var(--badge-warning-soft-foreground))",
            border: "hsl(var(--badge-warning-soft-border))",
          },
          "destructive-soft": {
            DEFAULT: "hsl(var(--badge-destructive-soft))",
            hover: "hsl(var(--badge-destructive-soft-hover))",
            foreground: "hsl(var(--badge-destructive-soft-foreground))",
            border: "hsl(var(--badge-destructive-soft-border))",
          },
          "primary-soft": {
            DEFAULT: "hsl(var(--badge-primary-soft))",
            hover: "hsl(var(--badge-primary-soft-hover))",
            foreground: "hsl(var(--badge-primary-soft-foreground))",
            border: "hsl(var(--badge-primary-soft-border))",
          },
        },
        progress: {
          paused: "hsl(var(--progress-paused))",
          proportion: "hsl(var(--progress-proportion))",
        },
        chart: {
          1: "hsl(var(--chart-1))",
          2: "hsl(var(--chart-2))",
          3: "hsl(var(--chart-3))",
          4: "hsl(var(--chart-4))",
          5: "hsl(var(--chart-5))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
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
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  darkMode: "class",
  plugins: [require("tailwindcss-animate")],
};
