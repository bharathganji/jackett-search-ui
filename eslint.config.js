import js from "@eslint/js";
import importPlugin from "eslint-plugin-import";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import unusedImports from "eslint-plugin-unused-imports";
import globals from "globals";
import tseslint from "typescript-eslint";

import {
  LEGACY_COMPLEXITY_ALLOWLIST,
  LEGACY_COMPLEXITY_MAX,
  LEGACY_FUNCTION_LINES_MAX,
  STRICT_COMPLEXITY_MAX,
  STRICT_FUNCTION_LINES_MAX,
  toEslintFilePatterns,
} from "./scripts/eslint-legacy-allowlist.mjs";

export default tseslint.config(
  { ignores: ["dist", "coverage"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
      import: importPlugin,
      "unused-imports": unusedImports,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
      // Import rules - disabled to avoid conflict with Prettier's sort-imports plugin
      // "import/order": [
      //   "error",
      //   {
      //     groups: [
      //       "builtin",
      //       "external",
      //       "internal",
      //       "parent",
      //       "sibling",
      //       "index",
      //     ],
      //     "newlines-between": "always",
      //     alphabetize: { order: "asc", caseInsensitive: true },
      //   },
      // ],
      "import/no-duplicates": "error",
      // Unused imports
      "unused-imports/no-unused-imports": "error",
      "unused-imports/no-unused-vars": [
        "warn",
        {
          vars: "all",
          varsIgnorePattern: "^_",
          args: "after-used",
          argsIgnorePattern: "^_",
        },
      ],
      // TypeScript specific
      "@typescript-eslint/no-unused-vars": "off", // handled by unused-imports
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    files: ["scripts/**/*.mjs"],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: globals.node,
    },
  },
  {
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/contexts/**/*.{ts,tsx}",
      "src/hooks/**/*.{ts,tsx}",
      "src/lib/**/*.{ts,tsx}",
      "functions/**/*.ts",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "max-lines": [
        "error",
        { max: 450, skipBlankLines: true, skipComments: true },
      ],
      "max-lines-per-function": [
        "error",
        {
          max: STRICT_FUNCTION_LINES_MAX,
          skipBlankLines: true,
          skipComments: true,
        },
      ],
      complexity: ["error", { max: STRICT_COMPLEXITY_MAX }],
    },
  },
  {
    files: toEslintFilePatterns(LEGACY_COMPLEXITY_ALLOWLIST),
    rules: {
      "max-lines-per-function": [
        "error",
        {
          max: LEGACY_FUNCTION_LINES_MAX,
          skipBlankLines: true,
          skipComments: true,
        },
      ],
      complexity: ["error", { max: LEGACY_COMPLEXITY_MAX }],
    },
  },
  {
    files: ["src/types/**/*.{ts,tsx}", "**/types.ts"],
    ignores: ["**/*.test.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "ExportNamedDeclaration[declaration.type='VariableDeclaration']",
          message:
            "Type modules must not export runtime values. Move executable logic or constants to src/lib/.",
        },
        {
          selector:
            "ExportNamedDeclaration[declaration.type='FunctionDeclaration']",
          message:
            "Type modules must not export runtime functions. Move executable logic to src/lib/.",
        },
        {
          selector:
            "ExportNamedDeclaration[declaration.type='ClassDeclaration']",
          message:
            "Type modules must not export runtime classes. Move executable logic to src/lib/.",
        },
        {
          selector:
            "ExportNamedDeclaration[declaration.type='TSEnumDeclaration']",
          message:
            "Type modules must not export runtime enums. Use union types or move constants to src/lib/.",
        },
        {
          selector: "ExportDefaultDeclaration",
          message:
            "Type modules must not use default runtime exports. Move executable logic to src/lib/.",
        },
      ],
    },
  }
);
