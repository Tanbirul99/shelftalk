import {
  BarChart3,
  BookOpen,
  Code2,
  LayoutDashboard,
  MessagesSquare,
  Package,
  Percent,
  Settings,
  SquareTerminal,
  Truck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
};

export type NavGroup = { label?: string; items: NavItem[] };

/** Single source of truth for dashboard navigation and page headers. */
export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      {
        title: "Overview",
        href: "/app",
        icon: LayoutDashboard,
        description: "Your assistant at a glance.",
      },
    ],
  },
  {
    label: "Catalog",
    items: [
      {
        title: "Products",
        href: "/app/products",
        icon: Package,
        description: "Products, variants, prices and stock.",
      },
      {
        title: "Offers",
        href: "/app/offers",
        icon: Percent,
        description: "Discounts, bulk prices and combo bundles.",
      },
      {
        title: "Delivery",
        href: "/app/delivery",
        icon: Truck,
        description: "Delivery zones, charges and times by district.",
      },
      {
        title: "Knowledge",
        href: "/app/knowledge",
        icon: BookOpen,
        description: "FAQs and store policies the assistant can quote.",
      },
    ],
  },
  {
    label: "Assistant",
    items: [
      {
        title: "Playground",
        href: "/app/playground",
        icon: SquareTerminal,
        description: "Chat with your assistant and see why it answers the way it does.",
      },
      {
        title: "Conversations",
        href: "/app/conversations",
        icon: MessagesSquare,
        description: "What customers asked and what the assistant replied.",
      },
      {
        title: "Analytics",
        href: "/app/analytics",
        icon: BarChart3,
        description: "Questions, products in demand and unanswered queries.",
      },
      {
        title: "Widget",
        href: "/app/widget",
        icon: Code2,
        description: "Customise the chat widget and copy the install snippet.",
      },
    ],
  },
];

export const SETTINGS_NAV: NavItem = {
  title: "Settings",
  href: "/app/settings",
  icon: Settings,
  description: "Store profile and account.",
};

export const ALL_NAV_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_NAV];

export function getNavItem(href: string): NavItem {
  const item = ALL_NAV_ITEMS.find((i) => i.href === href);
  if (!item) throw new Error(`Unknown nav item: ${href}`);
  return item;
}
