"use client";

import {
  createContext,
  useContext,
  useEffect,
  type ReactNode,
} from "react";

/*
 * The site uses one fixed theme: lilac and white.
 * There is no dark mode and no theme toggle.
 * The old saved theme value is cleared on load.
 */
export type Theme = "light";

const STORAGE_KEY = "gbyt-theme";

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext =
  createContext<ThemeContextValue | undefined>(
    undefined
  );

export function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  useEffect(() => {
    window.localStorage.removeItem(STORAGE_KEY);

    document.documentElement.classList.remove("dark");

    document.documentElement.dataset.theme = "light";
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: "light",
        setTheme: () => {},
        toggleTheme: () => {},
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      "useTheme must be used inside ThemeProvider"
    );
  }

  return context;
}
