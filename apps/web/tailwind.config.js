/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: "#2563EB",
          "blue-hover": "#1D4ED8",
          dark: "#1D4ED8",
          navy: "#171717",
          light: "#EFF6FF",
        },
        surface: {
          canvas: "#FFFFFF",
          subtle: "#FAFAFA",
          muted: "#F4F4F5",
        },
        border: {
          subtle: "#E5E5E5",
          strong: "#D4D4D4",
          active: "#2563EB",
        },
        content: {
          primary: "#171717",
          secondary: "#525252",
          muted: "#737373",
        },
        status: {
          success: "#16A34A",
          warning: "#B45309",
          error: "#DC2626",
        },
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        subtle: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        card: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        popover: "0 8px 24px 0 rgba(0, 0, 0, 0.06)",
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "8px",
        lg: "12px",
        xl: "16px",
      },
    },
  },
  plugins: [],
};
