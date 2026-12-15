import {
  BookOpen,
  LayoutDashboard,
  MessageSquare,
  Radio,
  Settings,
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
  { label: "Dashboard", to: "/", icon: LayoutDashboard },
  { label: "Mensajes", to: "/messages", icon: MessageSquare },
  { label: "Canales", to: "/channels", icon: Radio },
  { label: "Objetivos", to: "/goals", icon: Target },
  { label: "Configuración", to: "/settings", icon: Settings },
  { label: "Documentación", to: "/docs", icon: BookOpen },
];
