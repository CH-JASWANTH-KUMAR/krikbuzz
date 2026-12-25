import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Filter,
  Home,
  Info,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Play,
  Radio,
  RefreshCw,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  UserCircle2,
  Wifi,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ICON_STROKE_WIDTH, type AppIconName } from "./icon-registry";

const APP_ICON_MAP: Record<AppIconName, LucideIcon> = {
  home: Home,
  matches: Trophy,
  search: Search,
  user: UserCircle2,
  settings: Settings,
  calendar: Calendar,
  clock: Clock,
  filter: Filter,
  refresh: RefreshCw,
  chevron_right: ChevronRight,
  arrow_right: ArrowRight,
  share: Share2,
  menu: Menu,
  close: X,
  notification: Bell,
  connection: Wifi,
  info: Info,
  warning: AlertTriangle,
  error: AlertCircle,
  check: CheckCircle2,
  map_pin: MapPin,
  shield_check: ShieldCheck,
  send: Send,
  message: MessageSquare,
  sparkles: Sparkles,
  sun: Sun,
  moon: Moon,
  login: LogIn,
  logout: LogOut,
  live: Radio,
  play: Play,
  external: ExternalLink,
};

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  className?: string;
  label?: string;
  strokeWidth?: number;
}

/**
 * Standardized Lucide wrapper enforcing Krikbuzz stroke weight (1.8),
 * consistent sizing, and accessible labeling.
 */
export function AppIcon({
  name,
  size = 18,
  className,
  label,
  strokeWidth = ICON_STROKE_WIDTH,
}: AppIconProps) {
  const Icon = APP_ICON_MAP[name];
  return (
    <Icon
      width={size}
      height={size}
      strokeWidth={strokeWidth}
      className={cn("shrink-0", className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
    />
  );
}
