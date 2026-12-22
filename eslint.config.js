import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  { ignores: ["dist"] },
  js.configs.recommended,
  react.configs.flat.recommended,
  react.configs.flat["jsx-runtime"],
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { "react-hooks": reactHooks },
    settings: { react: { version: "detect" } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-console": ["error", { allow: ["warn", "error"] }],
      // React 18 masih menulis atribut ini huruf kecil.
      "react/no-unknown-property": ["error", { ignore: ["fetchpriority"] }],
      "no-empty": ["error", { allowEmptyCatch: true }],
      "react/prop-types": "off",
      "react/no-unescaped-entities": "off",
    },
  },
];
