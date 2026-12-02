import { isMacPlatform } from "@/hooks/useLocalStorageState";

export const SIDEBAR_WIDTH_PX = 272;
export const SIDEBAR_COLLAPSED_WIDTH_PX = 56;

export const shortcutLabel = () => (isMacPlatform() ? "⌘K" : "Ctrl K");
