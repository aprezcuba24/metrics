import {
  BarChart3,
  Home,
  MessageSquare,
  Radio,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  disabled?: boolean;
}

export const NAVIGATION: NavItem[] = [
  { label: "Inicio", to: "/", icon: Home },
  { label: "Mensajes", to: "/messages", icon: MessageSquare, disabled: true },
  { label: "Canales", to: "/channels", icon: Radio, disabled: true },
  { label: "Objetivos", to: "/goals", icon: Target, disabled: true },
  { label: "Métricas", to: "/metrics", icon: BarChart3, disabled: true },
];
