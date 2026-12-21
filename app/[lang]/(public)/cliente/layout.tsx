"use client";

import React, { useEffect, useState, use } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  CalendarCheck,
  Heart,
  LogOut,
  MessageCircle,
  ShoppingCart,
  UserRound,
  Users,
} from "lucide-react";
import { BrandBar } from "@/app/_components/PortalVisuals";

export default function ClienteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = use(params);
  const router = useRouter();
  const pathname = usePathname();
  const isEn = lang === "en";

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [unreadMsgs, setUnreadMsgs] = useState(0);

  useEffect(() => {
    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push(`/${lang}/login`);
        return;
      }

      setUser(session.user);

      const { count } = await supabase
        .from("mensagens")
        .select("*", { count: "exact", head: true })
        .eq("receiver_id", session.user.id)
        .eq("lida", false);

      setUnreadMsgs(count || 0);
      setLoading(false);
    };

    checkSession();
  }, [lang, router, pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push(`/${lang}`);
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] bg-slate-50 flex items-center justify-center text-slate-500 text-sm font-medium">
        {isEn ? "Loading your family portal…" : "A carregar o portal da família…"}
      </div>
    );
  }

  const navItems = [
    {
      href: `/${lang}/cliente/dashboard`,
      active: pathname.includes("/dashboard"),
      icon: CalendarCheck,
      label: isEn ? "My Bookings" : "As Minhas Reservas",
    },
    {
      href: `/${lang}/cliente/criancas`,
      active: pathname.includes("/criancas"),
      icon: Users,
      label: isEn ? "My Children" : "Os Meus Filhos",
    },
    {
      href: `/${lang}/cliente/mensagens`,
      active: pathname.includes("/mensagens"),
      icon: MessageCircle,
      label: isEn ? "Messages" : "Mensagens",
      badge: unreadMsgs,
    },
    {
      href: `/${lang}/cliente/favoritos`,
      active: pathname.includes("/favoritos"),
      icon: Heart,
      label: isEn ? "Wishlists" : "Favoritos",
    },
    {
      href: `/${lang}/carrinho`,
      active: pathname.includes("/carrinho"),
      icon: ShoppingCart,
      label: isEn ? "Cart" : "Carrinho",
    },
    {
      href: `/${lang}/cliente/perfil`,
      active: pathname.includes("/perfil"),
      icon: UserRound,
      label: isEn ? "Profile & Security" : "Perfil e Segurança",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      {/* SUB-NAVEGAÇÃO DO PORTAL DOS PAIS */}
      <div className="bg-white border-b border-slate-200 sticky top-16 md:top-20 z-30 shadow-sm">
        <BrandBar />
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar py-3">
          <nav className="flex items-center gap-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-md text-sm font-semibold whitespace-nowrap no-underline transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                  item.active
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="bg-amber-400 text-slate-900 text-[11px] font-bold px-2 py-0.5 rounded-full">
                    {item.badge}
                  </span>
                )}
              </Link>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 px-3.5 py-2.5 rounded-md border border-slate-200 bg-white cursor-pointer whitespace-nowrap transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {isEn ? "Sign out" : "Sair"}
          </button>
        </div>
      </div>

      {/* CONTEÚDO DA PÁGINA */}
      <div className="max-w-[1200px] mx-auto px-4 md:px-6 pt-8 pb-20">
        {children}
      </div>
    </div>
  );
}