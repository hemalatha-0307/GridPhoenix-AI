/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      boxShadow: {
        panel: "0 24px 60px rgba(15, 23, 42, 0.08)",
        soft: "0 18px 40px rgba(37, 99, 235, 0.12)"
      },
      backgroundImage: {
        "control-grid":
          "radial-gradient(circle at top left, rgba(147, 197, 253, 0.28), transparent 32%), radial-gradient(circle at bottom right, rgba(226, 232, 240, 0.95), transparent 36%)"
      }
    }
  },
  plugins: []
};
