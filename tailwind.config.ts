import type { Config } from "tailwindcss";

const themeColor = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;
const paired = (name: string) => ({ DEFAULT: themeColor(name), foreground: themeColor(`${name}-foreground`) });

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        background: themeColor("background"),
        foreground: themeColor("foreground"),
        border: themeColor("border"),
        input: themeColor("input"),
        ring: themeColor("ring"),
        card: paired("card"),
        popover: paired("popover"),
        primary: paired("primary"),
        secondary: paired("secondary"),
        muted: paired("muted"),
        accent: paired("accent"),
        destructive: paired("destructive"),
      },
    },
  },
  plugins: [],
} satisfies Config;
