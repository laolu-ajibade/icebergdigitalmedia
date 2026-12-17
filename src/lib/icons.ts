import React from "react";
import {
  Package,
  Shirt,
  Coffee,
  Gift,
  Flag,
  Briefcase,
  FileText,
  Tag,
  CreditCard,
  ShoppingBag,
  Printer,
  Palette,
  Layers,
  Box,
  Sparkles,
  Award,
  BookOpen,
  Camera,
  Crown,
  Gem,
  Heart,
  Image as ImageIcon,
  Mail,
  Megaphone,
  PenTool,
  Scissors,
  ShieldCheck,
  ShoppingCart,
  Star,
  Sticker,
  Store,
  Ticket,
  Truck,
  Umbrella,
  Watch,
  Zap,
} from "lucide-react";

export interface LucideIconOption {
  name: string;
  component: React.ElementType;
}

export const LUCIDE_ICON_OPTIONS: LucideIconOption[] = [
  { name: "Package", component: Package },
  { name: "Shirt", component: Shirt },
  { name: "Coffee", component: Coffee },
  { name: "Gift", component: Gift },
  { name: "Flag", component: Flag },
  { name: "Briefcase", component: Briefcase },
  { name: "FileText", component: FileText },
  { name: "Tag", component: Tag },
  { name: "CreditCard", component: CreditCard },
  { name: "ShoppingBag", component: ShoppingBag },
  { name: "Printer", component: Printer },
  { name: "Palette", component: Palette },
  { name: "Layers", component: Layers },
  { name: "Box", component: Box },
  { name: "Sparkles", component: Sparkles },
  { name: "Award", component: Award },
  { name: "BookOpen", component: BookOpen },
  { name: "Camera", component: Camera },
  { name: "Crown", component: Crown },
  { name: "Gem", component: Gem },
  { name: "Heart", component: Heart },
  { name: "Image", component: ImageIcon },
  { name: "Mail", component: Mail },
  { name: "Megaphone", component: Megaphone },
  { name: "PenTool", component: PenTool },
  { name: "Scissors", component: Scissors },
  { name: "ShieldCheck", component: ShieldCheck },
  { name: "ShoppingCart", component: ShoppingCart },
  { name: "Star", component: Star },
  { name: "Sticker", component: Sticker },
  { name: "Store", component: Store },
  { name: "Ticket", component: Ticket },
  { name: "Truck", component: Truck },
  { name: "Umbrella", component: Umbrella },
  { name: "Watch", component: Watch },
  { name: "Zap", component: Zap },
];

export const categoryIconMap: Record<string, React.ElementType> =
  Object.fromEntries(
    LUCIDE_ICON_OPTIONS.map((item) => [item.name, item.component])
  );

export function getCategoryIcon(iconName?: string): React.ElementType {
  if (!iconName) return Package;
  return categoryIconMap[iconName] || Package;
}
