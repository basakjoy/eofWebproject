"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  TrendingUp,
  FileText,
  BookOpen,
  Users,
  Settings,
  Shield,
  ChevronLeft,
  ChevronDown,
  BarChart3,
  Wallet,
  Bell,
  LogOut,
  Grid3x3,
  Newspaper,
  Activity,
  Layers,
  Percent,
  MessageSquare,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";
import { LogoIcon } from "./LogoIcon";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/context/LanguageContext";
import { isSuperAdminUser } from "@/lib/authUtils";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

interface SubItem {
  id: string;
  label: string;
  path: string;
}

interface MenuItem {
  id: string;
  label: string;
  icon: any;
  badge?: number | string;
  subItems: SubItem[];
}

export function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const { t } = useLanguage();

  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({
    dashboard: true,
    member: false,
    analytics: true,
    content: false,
    finance: false,
    investments: true,
    signals: true,
    wallet: true,
  });

  const toggleMenu = (menuId: string) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuId]: !prev[menuId],
    }));
  };

  const adminMenuItems: MenuItem[] = [
    {
      id: "dashboard",
      label: t('admin.dashboard', 'DASHBOARD'),
      icon: LayoutDashboard,
      subItems: [
        { id: "overview", label: t('admin.overview', 'Overview'), path: "/admin" },
      ],
    },
    {
      id: "member",
      label: t('admin.users', 'MEMBER'),
      icon: Users,
      subItems: [
        { id: "users", label: t('admin.users', 'User Management'), path: "/admin/users" },
      ],
    },
    {
      id: "analytics",
      label: t('admin.analytics', 'ANALYTICS'),
      icon: BarChart3,
      subItems: [
        { id: "analytics", label: t('admin.analytics', 'Analytics'), path: "/admin/analytics" },
        { id: "signals", label: t('admin.signals', 'Signals'), path: "/admin/signals" },
        { id: "trade-history", label: "Trade history", path: "/admin/trade-history" },
      ],
    },
    {
      id: "content",
      label: t('admin.articles', 'CONTENT'),
      icon: FileText,
      subItems: [
        { id: "articles", label: t('admin.articles', 'Articles'), path: "/admin/articles" },
        { id: "brokers", label: t('admin.brokers', 'Brokers'), path: "/admin/brokers" },
      ],
    },
    {
      id: "support",
      label: t('admin.support', 'SUPPORT'),
      icon: MessageSquare,
      subItems: [
        { id: "client-support", label: t('admin.support', 'Client Support'), path: "/admin/support" },
      ],
    },
    {
      id: "finance",
      label: t('admin.deposits', 'FINANCE'),
      icon: Wallet,
      subItems: [
        { id: "deposits", label: t('admin.deposits', 'Deposits'), path: "/admin/deposits" },
        { id: "logs", label: t('admin.logs', 'System Logs'), path: "/admin/logs" },
      ],
    },
    ...(isSuperAdminUser(user)
      ? [{
          id: "super-admin",
          label: "SUPER ADMIN",
          icon: Shield,
          subItems: [
            { id: "control-center", label: "Control Center", path: "/super-admin" },
          ],
        }]
      : []),
  ];

  const investorMenuItems: MenuItem[] = [
    {
      id: "investor-dashboard",
      label: t('dashboard.title', 'DASHBOARD'),
      icon: LayoutDashboard,
      subItems: [
        { id: "overview", label: t('admin.overview', 'Overview'), path: "/dashboard/user" }
      ]
    },
    {
      id: "investments",
      label: t('investments.title', 'INVESTMENTS'),
      icon: TrendingUp,
      subItems: [
        { id: "invest-list", label: t('investorDashboard.myInvestments', 'My Investments'), path: "/dashboard/investments" },
      ]
    },
    {
      id: "wallet",
      label: t('dashboard.portfolio', 'WALLET'),
      icon: Wallet,
      subItems: [
        { id: "trans", label: t('transactions.title', 'Transactions'), path: "/dashboard/transactions" }
      ]
    }
  ];

  const premiumMenuItems: MenuItem[] = [
    {
      id: "premium-dashboard",
      label: t('dashboard.title', 'DASHBOARD'),
      icon: LayoutDashboard,
      subItems: [
        { id: "overview", label: t('admin.overview', 'Overview'), path: "/dashboard/premium" }
      ]
    },
    {
      id: "signals",
      label: t('nav.signals', 'SIGNALS'),
      icon: TrendingUp,
      subItems: [
        { id: "active-signals", label: t('liveSignals.title', 'Forex Signals'), path: "/signals" },
        { id: "analysis", label: t('nav.marketAnalysis', 'Market Analysis'), path: "/market-analysis" }
      ]
    }
  ];

  const getMenuItems = (): MenuItem[] => {
    if (pathname.startsWith("/admin")) {
      return adminMenuItems;
    }

    if (!user) return adminMenuItems;

    switch (user.role) {
      case "admin":
        return adminMenuItems;
      case "investor":
        return investorMenuItems;
      case "premium":
        return premiumMenuItems;
      default:
        return investorMenuItems;
    }
  };

  const canAccessAdminPath = (path: string) => {
    if (!user?.adminPermissionsConfigured || isSuperAdminUser(user)) return true;
    const permissionsByPath: Record<string, string[]> = {
      '/admin': ['view_admin_dashboard'],
      '/admin/users': ['view_users', 'manage_users'],
      '/admin/analytics': ['view_analytics'],
      '/admin/signals': ['create_signal', 'view_signals', 'edit_signals', 'delete_signals'],
      '/admin/articles': ['view_articles', 'manage_articles', 'view_insights'],
      '/admin/brokers': ['view_brokers', 'manage_brokers'],
      '/admin/deposits': ['view_deposits', 'manage_deposits'],
      '/admin/support': ['view_support', 'manage_support'],
      '/admin/logs': ['view_activity_logs'],
      '/admin/trade-history': ['view_trade_history', 'manage_trade_history'],
    };
    const requiredPermissions = permissionsByPath[path] || [];
    return !requiredPermissions.length ||
      requiredPermissions.some((permission) => user.permissions?.includes(permission));
  };

  const items = getMenuItems()
    .map((menu) => ({
      ...menu,
      subItems: menu.subItems.filter((sub) => canAccessAdminPath(sub.path)),
    }))
    .filter((menu) => menu.subItems.length > 0);

  const isMenuGroupActive = (menu: MenuItem) => {
    return menu.subItems.some((sub) => {
      if (pathname === sub.path) return true;
      return sub.path !== "/admin" && pathname.startsWith(sub.path);
    });
  };

  const isSubItemActive = (subPath: string) => {
    if (pathname === subPath) return true;
    if (subPath === '/admin') return false;
    return pathname.startsWith(subPath);
  };

  return (
    <aside
      className={cn(
        "h-screen glass-morphism-sidebar transition-all duration-300 flex flex-col z-40 md:sticky md:top-0",
        "fixed left-0 top-0 border-r border-white/5 bg-background/90 backdrop-blur-xl shadow-2xl",
        collapsed ? "w-16 sm:w-20" : "w-64 sm:w-72"
      )}
    >
      {/* Logo Section */}
      <div className="flex h-16 sm:h-20 items-center justify-between px-4 sm:px-5 border-b border-white/5 bg-white/[0.01]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center flex-shrink-0 bg-gradient-to-tr from-primary/30 to-primary/10 rounded-xl p-[1px] border border-primary/20">
            <LogoIcon size={36} rounded />
          </div>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="min-w-0"
            >
              <p className="font-display font-bold text-sm tracking-tight text-white leading-tight">
                EMPIRE OF
              </p>
              <p className="font-display font-black text-sm text-primary">
                FOREX
              </p>
            </motion.div>
          )}
        </div>

        <button
          onClick={onToggle}
          className="p-1.5 rounded-lg hover:bg-white/5 transition-colors text-slate-400 hover:text-white flex-shrink-0 border border-transparent hover:border-white/10 cursor-pointer"
          aria-label="Toggle sidebar"
        >
          {collapsed ? (
            <Grid3x3 className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
          ) : (
            <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
          )}
        </button>
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 py-4 sm:py-6 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent space-y-1 sm:space-y-1.5 px-3">
        {!collapsed && pathname.startsWith("/admin") && (
          <div className="px-3 py-2 mb-2 text-[10px] sm:text-xs font-semibold tracking-widest text-slate-400 uppercase">
            {t('nav.admin', 'Admin Panel')}
          </div>
        )}
        {items.map((menu) => {
          const isOpen = expandedMenus[menu.id];
          const isGroupActive = isMenuGroupActive(menu);

          return (
            <div key={menu.id} className="space-y-1">
              <button
                onClick={() => toggleMenu(menu.id)}
                className={cn(
                  "w-full flex items-center justify-between px-3 sm:px-4 py-2.5 sm:py-3.5 rounded-xl transition-all duration-200 group text-left cursor-pointer",
                  "text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent",
                  isGroupActive && "bg-white/[0.02] text-white border-white/[0.03] shadow-md shadow-black/10",
                  collapsed && "justify-center px-0"
                )}
                title={collapsed ? menu.label : undefined}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <menu.icon
                    className={cn(
                      "w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 transition-transform duration-300 group-hover:scale-110",
                      isGroupActive ? "text-primary" : "text-slate-400"
                    )}
                  />
                  {!collapsed && (
                    <span className="text-xs sm:text-sm font-semibold tracking-wide font-display">
                      {menu.label}
                    </span>
                  )}
                </div>

                {!collapsed && (
                  <div className="flex items-center gap-2">
                    {menu.badge && (
                      <span className="bg-red-500 text-white font-bold text-[10px] px-1.5 py-0.5 rounded-full flex items-center justify-center animate-pulse shadow-lg shadow-red-500/20">
                        {menu.badge}
                      </span>
                    )}
                    <ChevronDown
                      className={cn(
                        "w-4 h-4 text-slate-500 transition-transform duration-300",
                        isOpen ? "transform rotate-0" : "transform -rotate-90 text-slate-400"
                      )}
                    />
                  </div>
                )}
              </button>

              <AnimatePresence initial={false}>
                {isOpen && !collapsed && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    className="overflow-hidden pl-7 sm:pl-8 pr-1 space-y-0.5 border-l border-white/5 ml-5 sm:ml-6 mt-1"
                  >
                    {menu.subItems.map((sub) => {
                      const active = isSubItemActive(sub.path);
                      return (
                        <Link
                          key={sub.id}
                          href={sub.path}
                          className={cn(
                            "flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg text-xs sm:text-sm transition-all duration-200",
                            "text-slate-400 hover:text-white hover:bg-white/[0.02]",
                            active &&
                            "text-primary bg-primary/10 border-l-2 border-primary font-medium pl-3 shadow-inner shadow-primary/5"
                          )}
                        >
                          <span className="truncate">{sub.label}</span>
                        </Link>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      {/* User Footer / Profile area */}
      {!collapsed && user && (
        <div className="p-4 sm:p-5 border-t border-white/5 bg-white/[0.01] space-y-3 sm:space-y-4">
          <div className="bg-background rounded-2xl p-3 sm:p-4 border border-white/5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center flex-shrink-0 shadow-lg shadow-primary/20">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-white truncate leading-snug">
                {user.name || user.role.toUpperCase()}
              </p>
              <p className="text-[9px] text-slate-500 uppercase tracking-widest font-semibold mt-0.5">
                {user.role.toUpperCase()}
              </p>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/10 rounded-xl transition-all duration-200 text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span>{t('nav.logout', 'Logout Account')}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
