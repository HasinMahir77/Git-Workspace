import { Settings, SquareTerminal } from "lucide-react";
import type { SettingsSection } from "./settings.types";
import type { Theme } from "../git/workspace.types";

export const SETTINGS_SECTIONS = [
  { id: "general", label: "General", icon: Settings },
  { id: "environment", label: "Git environment", icon: SquareTerminal },
] satisfies { id: SettingsSection; label: string; icon: typeof Settings }[];

export const THEME_OPTIONS = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] satisfies { value: Theme; label: string }[];
