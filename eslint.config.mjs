import tseslint from "typescript-eslint";

export function createNodePackageConfig(tsconfigRootDir) {
  return tseslint.config(
    {
      ignores: ["dist/**", "node_modules/**", "coverage/**"],
    },
    ...tseslint.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          projectService: {
            allowDefaultProject: ["*.config.mjs", "*.config.ts"],
          },
          tsconfigRootDir,
        },
      },
      rules: {
        "@typescript-eslint/consistent-type-imports": [
          "error",
          { prefer: "type-imports", fixStyle: "inline-type-imports" },
        ],
        "@typescript-eslint/no-explicit-any": "error",
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
      },
    },
  );
}

export default createNodePackageConfig(import.meta.dirname);
