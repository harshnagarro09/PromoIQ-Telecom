/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_ANTHROPIC_API_KEY?: string;
  readonly VITE_ADVISOR_PROVIDER?: "canned" | "anthropic";
}
interface ImportMeta { readonly env: ImportMetaEnv }
