"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import BrandLogo from "@/app/components/BrandLogo";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled ? "glass-panel py-3" : "py-6 bg-transparent"
      }`}
    >
      <div className="px-6 md:px-12 lg:px-20 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 group">
          <BrandLogo size={36} className="h-9 w-9 transition-transform duration-300 group-hover:scale-105" />
          <span className="font-display font-bold text-lg tracking-tight">Canonê</span>
          <span className="font-mono-tech text-[9px] uppercase tracking-widest text-secondary mt-1">v2.0</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 font-mono-tech text-xs uppercase tracking-widest">
          <a href="#blueprint" className="hover:text-accent transition-colors">Plataforma</a>
          <a href="#collaboration" className="hover:text-accent transition-colors">Colaboração</a>
          <a href="#specification" className="hover:text-accent transition-colors">Teste grátis</a>
        </nav>

        <div className="flex items-center gap-3 font-mono-tech text-xs uppercase tracking-widest">
          <Link href="/login" className="hidden sm:block hover:text-accent transition-colors">Entrar</Link>
          <Link href="/cadastro" className="border border-foreground px-5 py-2.5 hover:bg-foreground hover:text-background transition-colors clip-tag">Criar conta</Link>
        </div>
      </div>
    </header>
  );
}
