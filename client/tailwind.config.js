/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        cream: { 50: "#fdfaf5", 100: "#f8f1e5", 200: "#efe1c8" },
        chai: { 400: "#c08552", 500: "#a8683a", 600: "#8b5229", 700: "#7c4a1e", 800: "#5c3615", 900: "#3d240e" },
        leaf: { 50: "#eef7ee", 100: "#d6ecd6", 500: "#3f8f4a", 600: "#2f7a3b", 700: "#256331" },
      },
      fontFamily: { sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "Roboto", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(61,36,14,.06), 0 4px 16px rgba(61,36,14,.06)" },
    },
  },
  plugins: [],
};
