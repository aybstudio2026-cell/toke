"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck2,
  CheckCircle2,
  ChevronDown,
  Menu,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Wallet,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import TokeLogoMark from "@/components/TokeLogoMark";
import CourtIllustration from "@/components/CourtIllustration";

const WA_BASE = "https://wa.me/51949174094";

function waLink(msg: string) {
  return `${WA_BASE}?text=${encodeURIComponent(msg)}`;
}

const FAQS = [
  {
    q: "¿Mis clientes verán canchas de otros complejos de la competencia?",
    a: "Nunca. Tu complejo recibe su propio enlace y cartel QR exclusivo (toke.pe/tu-complejo). Quien escanea tu QR solo ve tus canchas, tus tarifas y tu número de Yape/Plin.",
  },
  {
    q: "¿Cobran comisión por cada reserva que entra por Toke?",
    a: "Cero comisiones. El 100% del Yape, Plin o efectivo entra directo a tu cuenta y a tu caja. Solo pagas una suscripción fija mensual en soles.",
  },
  {
    q: "¿Qué pasa si dos personas intentan reservar la misma cancha a las 8 pm?",
    a: "Es imposible. Cuando el primer jugador selecciona el horario, la base de datos lo bloquea temporalmente (ej. 10 min) mientras sube su captura de Yape/Plin.",
  },
  {
    q: "¿Y si un cliente me llama o viene en persona a separar?",
    a: "Desde tu celular entras a tu Agenda, tocas '+ Reserva manual' y bloqueas esa hora en 5 segundos. Automáticamente desaparece como libre en tu link público.",
  },
  {
    q: "¿Cuánto demora poner mi complejo en marcha?",
    a: "El mismo día. Nosotros cargamos tus canchas, medidas y tarifas día/noche por ti y te entregamos tu cartel QR listo para imprimir en tu prueba gratuita de 15 días.",
  },
];

const PLANS = [
  {
    name: "Plan Emprendedor",
    price: "S/ 49",
    cycle: "/ mes",
    highlight: false,
    badge: "1 A 2 CANCHAS",
    perks: [
      "15 días de prueba piloto gratis sin tarjeta",
      "1 a 2 canchas (fútbol, vóley, básquet o pádel)",
      "Link exclusivo + Cartel QR listo para imprimir",
      "Reservas con adelanto Yape/Plin y ticket QR",
      "Agenda en grilla, reservas manuales y caja diaria",
    ],
    cta: "Probar 15 días gratis",
    waMsg:
      "Hola A&B Studio, quiero activar 15 días gratis de Toke en el Plan Emprendedor (S/ 49/mes, 1-2 canchas).",
  },
  {
    name: "Plan Complejo",
    price: "S/ 79",
    cycle: "/ mes",
    highlight: true,
    badge: "3 A 5 CANCHAS · MÁS ELEGIDO",
    perks: [
      "15 días de prueba piloto gratis sin tarjeta",
      "3 a 5 canchas con tarifas día, noche y fin de semana",
      "Reservas fijas semanales para caseros y academias",
      "Check-in rápido por código TK- y cuadre Yape vs. Efectivo",
      "Soporte directo por WhatsApp L–D (incluye horario punta)",
    ],
    cta: "Empezar con Plan Complejo",
    waMsg:
      "Hola A&B Studio, me interesa el Plan Complejo (S/ 79/mes, 3-5 canchas) de Toke con 15 días gratis.",
  },
  {
    name: "Plan Pro",
    price: "S/ 129",
    cycle: "/ mes",
    highlight: false,
    badge: "6+ CANCHAS · COMPLEJO GRANDE",
    perks: [
      "15 días de prueba piloto gratis sin tarjeta",
      "Canchas ilimitadas en tu complejo",
      "Logo propio de tu complejo en tu portal público",
      "Exportación de caja diaria a Excel en 1 clic",
      "Acompañamiento prioritario en noches y fines de semana",
    ],
    cta: "Consultar Plan Pro",
    waMsg:
      "Hola A&B Studio, me interesa el Plan Pro (S/ 129/mes, 6+ canchas) de Toke para mi complejo.",
  },
];

export default function TokeLandingClient() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const navLinks = [
    { href: "#como-funciona", label: "Cómo funciona" },
    { href: "#comparativa", label: "Antes vs. Después" },
    { href: "#deportes", label: "Deportes" },
    { href: "#planes", label: "Planes" },
    { href: "#preguntas", label: "Preguntas" },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex flex-col">
      {/* Navbar integrado: transparente arriba -> glass oscuro al hacer scroll */}
      <header
        className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
          scrolled || mobileOpen
            ? "bg-[#071a12]/92 backdrop-blur-xl border-b border-emerald-400/15 shadow-lg shadow-black/25"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 group"
          >
            <TokeLogoMark className="w-8 h-8 transition-transform group-hover:scale-105" />
            <span className="font-black text-base tracking-[0.2em] text-white">
              TOKE
            </span>
          </Link>

          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-xs font-semibold text-emerald-100/85"
          >
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="hover:text-[#a3e635] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden sm:inline-flex px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/15 transition"
            >
              Mi Panel
            </Link>
            <Link
              href="/demo-gol"
              className="px-3.5 py-2 rounded-xl text-xs font-black btn-toke-primary"
            >
              Ver Demo
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Cerrar menú" : "Abrir menú"}
              className="md:hidden p-2 rounded-xl text-emerald-100 hover:bg-white/10"
            >
              {mobileOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav className="md:hidden px-4 pb-5 pt-2 border-t border-white/10 bg-[#071a12] space-y-1">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block px-3.5 py-2.5 rounded-xl text-sm font-semibold text-emerald-100 hover:bg-white/10"
              >
                {item.label}
              </a>
            ))}
            <Link
              href="/login"
              onClick={() => setMobileOpen(false)}
              className="block px-3.5 py-2.5 rounded-xl text-sm font-bold text-[#a3e635] hover:bg-white/10"
            >
              Ingresar a mi Panel →
            </Link>
          </nav>
        )}
      </header>

      {/* HERO integrado con el navbar */}
      <section className="relative bg-[#071a12] text-white pt-28 pb-16 sm:pt-32 sm:pb-24 px-4 sm:px-6 overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[900px] h-[420px] rounded-full blur-3xl opacity-25"
          style={{
            background:
              "radial-gradient(circle, #a3e635 0%, #10b981 45%, transparent 72%)",
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0e2b1e] border border-lime-400/30 text-xs font-mono text-[#a3e635]">
              <Zap className="w-3.5 h-3.5" />
              SOFTWARE PARA DUEÑOS DE CANCHAS EN PERÚ
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight text-white leading-[1.06]">
              Tu propio QR para que tus clientes{" "}
              <span className="text-[#a3e635]">reserven solos al toque.</span>
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed max-w-xl">
              Deja de contestar 40 WhatsApps iguales todos los días. Con Toke tu
              complejo tiene su propia web de reservas con canchas visuales,
              seña por Yape/Plin, ticket QR anti-doble-reserva y caja diaria.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href="/demo-gol"
                className="px-6 py-3.5 rounded-xl text-sm font-black btn-toke-primary inline-flex items-center justify-center gap-2"
              >
                Probar Demo en vivo
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href={waLink(
                  "Hola A&B Studio, soy dueño de un complejo deportivo y quiero probar Toke 15 días gratis."
                )}
                target="_blank"
                rel="noreferrer"
                className="px-6 py-3.5 rounded-xl text-sm font-bold bg-[#0e2b1e] hover:bg-[#163d2b] text-white border border-emerald-400/30 inline-flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4 text-[#a3e635]" />
                Quiero Toke (15 días gratis)
              </a>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-xs text-emerald-200/85">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#a3e635]" />
                Cero competencia (solo tus canchas)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#a3e635]" />
                0% comisión por reserva
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#a3e635]" />
                Te lo dejamos listo hoy
              </span>
            </div>
          </div>

          {/* Showcase interactivo del complejo */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-[#0e2b1e]/95 border border-emerald-400/25 p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between text-xs border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <QrCode className="w-4 h-4 text-[#a3e635]" />
                  <span className="font-mono font-bold text-white">
                    toke.pe/tu-complejo
                  </span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#a3e635]/15 text-[#a3e635]">
                  Link exclusivo
                </span>
              </div>

              <div className="bg-white text-[#071a12] rounded-2xl p-4 flex items-center gap-4 shadow-md">
                <CourtIllustration
                  sportType="futbol_7"
                  surfaceType="grass_sintetico"
                  lengthM={42}
                  widthM={22}
                  className="w-24 h-36 rounded-xl shrink-0 shadow-sm"
                />
                <div className="space-y-2 min-w-0">
                  <span className="text-[10px] font-bold bg-[#071a12] text-[#a3e635] px-2 py-0.5 rounded-full">
                    Fútbol 7 · Grass
                  </span>
                  <p className="font-extrabold text-sm leading-tight">
                    Cancha 1 — Principal
                  </p>
                  <p className="text-xs text-slate-600">
                    Horarios libres en vivo con tarifas día y noche.
                  </p>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    <span className="text-[10px] font-mono font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded-lg">
                      7:00 pm · S/ 120
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-[#071a12] text-[#a3e635] px-2 py-0.5 rounded-lg">
                      8:00 pm ✓
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-[#071a12]/85 border border-white/10">
                  <p className="text-[10px] font-mono text-emerald-300">
                    BLOQUEO YAPE
                  </p>
                  <p className="font-extrabold text-white mt-0.5">10 min</p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#071a12]/85 border border-white/10">
                  <p className="text-[10px] font-mono text-emerald-300">
                    TICKET
                  </p>
                  <p className="font-extrabold text-[#a3e635] mt-0.5">
                    QR + TK-
                  </p>
                </div>
                <div className="p-2.5 rounded-xl bg-[#071a12]/85 border border-white/10">
                  <p className="text-[10px] font-mono text-emerald-300">CAJA</p>
                  <p className="font-extrabold text-white mt-0.5">Al toque</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CUERPO CLARO ORDENADO */}
      <main id="contenido-principal" className="flex-1">
        {/* SECCIÓN 2: CÓMO FUNCIONA (ordenada con línea de pasos) */}
        <section
          id="como-funciona"
          className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-10"
        >
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700">
              ASÍ FUNCIONA EN TU COMPLEJO
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#071a12] mt-1">
              Ordena tus reservas en 3 pasos simples
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Sin instalar programas ni enseñarles nada complicado a tus
              clientes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            {[
              {
                num: "01",
                icon: <QrCode className="w-5 h-5" />,
                title: "Pegas tu QR en la entrada y WhatsApp",
                desc: "Descargas tu cartel QR imprimible desde tu panel y pones tu enlace exclusivo en tu perfil y respuesta automática de WhatsApp.",
                tag: "Cartel A4 incluido",
              },
              {
                num: "02",
                icon: <Smartphone className="w-5 h-5" />,
                title: "El jugador reserva solo y sube su Yape",
                desc: "Elige cancha vertical y horario disponible en vivo, bloquea su turno por 10 min, yapea directo a tu número y recibe su ticket QR.",
                tag: "Cero dobles reservas",
              },
              {
                num: "03",
                icon: <Wallet className="w-5 h-5" />,
                title: "Confirmas en 1 toque y cuadras caja",
                desc: "Desde tu celular apruebas la captura Yape/Plin, validas el ingreso por código TK- y cierras el día viendo Yape vs. Efectivo.",
                tag: "Cuadre automático",
              },
            ].map((step) => (
              <div
                key={step.num}
                className="toke-card rounded-3xl p-6 flex flex-col justify-between gap-4 relative overflow-hidden"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-11 h-11 rounded-2xl bg-[#071a12] text-[#a3e635] flex items-center justify-center">
                      {step.icon}
                    </div>
                    <span className="font-mono text-2xl font-black text-emerald-900/15">
                      {step.num}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-[#071a12]">
                    {step.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
                <span className="inline-block self-start text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  {step.tag}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* SECCIÓN 3: ANTES VS DESPUÉS (contraste fuerte) */}
        <section
          id="comparativa"
          className="scroll-mt-20 bg-white border-y border-[#dce5df] py-14 sm:py-16 px-4 sm:px-6"
        >
          <div className="max-w-5xl mx-auto space-y-8">
            <div className="text-center max-w-2xl mx-auto">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700">
                EL CAMBIO REAL
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#071a12] mt-1">
                ¿Cuánto tiempo y dinero pierdes hoy con el cuaderno?
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Antes */}
              <div className="rounded-3xl bg-rose-50/70 border border-rose-200 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-rose-700">
                    SIN TOKE
                  </span>
                  <span className="text-xs font-bold text-rose-700">
                    Cuaderno + WhatsApp manual
                  </span>
                </div>
                <ul className="space-y-3 text-xs sm:text-sm text-slate-700">
                  {[
                    "Responder 40 mensajes diarios de '¿tienes libre a las 8?'",
                    "Turnos separados de palabra que nunca llegan (cancha vacía)",
                    "Errores de doble reserva cuando atiende más de una persona",
                    "Al cerrar la noche nunca cuadra cuánto entró en Yape vs. efectivo",
                  ].map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Después */}
              <div className="rounded-3xl bg-[#071a12] text-white border border-emerald-900 p-6 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold uppercase text-[#a3e635]">
                    CON TOKE
                  </span>
                  <span className="text-xs font-bold text-emerald-200">
                    QR propio + Panel en tu celular
                  </span>
                </div>
                <ul className="space-y-3 text-xs sm:text-sm text-emerald-50">
                  {[
                    "Tus clientes miran horarios libres solos las 24 horas del día",
                    "Adelanto Yape/Plin obligatorio antes de confirmar el turno",
                    "Bloqueo automático en base de datos: cero dobles reservas",
                    "Caja diaria exacta separando Yape, Plin, efectivo y saldos",
                  ].map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#a3e635] shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* SECCIÓN 4: DEPORTES SOPORTADOS + FUNCIONES CLAVE */}
        <section
          id="deportes"
          className="scroll-mt-20 max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-10"
        >
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700">
              MULTIDEPORTE VISUAL
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#071a12] mt-1">
              Cada cancha se muestra con su campo real y medidas
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Fútbol 5, 7, 8, 11, vóley, básquet, pádel, tenis o losas
              multiusos: tus clientes reconocen al instante dónde van a jugar.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {(
              [
                {
                  sport: "futbol_7",
                  surface: "grass_sintetico",
                  label: "Fútbol 5 / 7 / 8",
                  dim: [42, 22],
                },
                {
                  sport: "voley",
                  surface: "losa_cemento",
                  label: "Vóley",
                  dim: [18, 9],
                },
                {
                  sport: "basket",
                  surface: "parquet",
                  label: "Básquet",
                  dim: [28, 15],
                },
                {
                  sport: "padel",
                  surface: "acrilico",
                  label: "Pádel / Tenis",
                  dim: [20, 10],
                },
              ] as const
            ).map((item) => (
              <div
                key={item.sport}
                className="toke-card rounded-3xl p-4 flex flex-col items-center gap-3 text-center"
              >
                <CourtIllustration
                  sportType={item.sport}
                  surfaceType={item.surface}
                  lengthM={item.dim[0]}
                  widthM={item.dim[1]}
                  className="w-28 h-44 rounded-2xl shadow-sm"
                />
                <p className="text-xs font-extrabold text-[#071a12]">
                  {item.label}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="toke-card rounded-2xl p-5 space-y-1.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-extrabold text-[#071a12]">
                Check-in rápido en puerta
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cada reserva genera un código corto (ej. TK-8F4K2A) y QR para
                verificar al grupo al llegar.
              </p>
            </div>
            <div className="toke-card rounded-2xl p-5 space-y-1.5">
              <CalendarCheck2 className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-extrabold text-[#071a12]">
                Tarifas día y noche automáticas
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cobra distinto en horario solar vs. noche con reflectores LED o
                fines de semana sin calcular nada a mano.
              </p>
            </div>
            <div className="toke-card rounded-2xl p-5 space-y-1.5">
              <MessageCircle className="w-5 h-5 text-emerald-600" />
              <h3 className="text-sm font-extrabold text-[#071a12]">
                Soporte real por WhatsApp L–D
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Atención humana directa en Trujillo y todo el Perú, incluyendo
                noches y fines de semana cuando más se llena tu complejo.
              </p>
            </div>
          </div>
        </section>

        {/* SECCIÓN 5: PLANES CLAROS EN SOLES */}
        <section
          id="planes"
          className="scroll-mt-20 bg-white border-y border-[#dce5df] py-14 sm:py-16 px-4 sm:px-6"
        >
          <div className="max-w-6xl mx-auto space-y-10">
            <div className="text-center max-w-2xl mx-auto">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700">
                PRECIOS CLAROS EN SOLES
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#071a12] mt-1">
                Sin comisiones por reserva ni contratos de permanencia
              </h2>
              <p className="text-sm text-slate-600 mt-2">
                Pruébalo 15 días gratis en tu complejo real antes de pagar un
                sol.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {PLANS.map((pl) => (
                <div
                  key={pl.name}
                  className={`rounded-3xl p-6 flex flex-col justify-between gap-6 ${
                    pl.highlight
                      ? "bg-[#071a12] text-white border-2 border-[#a3e635] shadow-xl"
                      : "toke-card"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-extrabold text-lg">{pl.name}</h3>
                      <span
                        className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full ${
                          pl.highlight
                            ? "bg-[#a3e635] text-[#071a12]"
                            : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        }`}
                      >
                        {pl.badge}
                      </span>
                    </div>

                    <p className="text-4xl font-black font-mono">
                      {pl.price}{" "}
                      <span
                        className={`text-xs font-sans font-semibold ${
                          pl.highlight ? "text-emerald-200" : "text-slate-500"
                        }`}
                      >
                        {pl.cycle}
                      </span>
                    </p>

                    <ul className="space-y-2.5 text-xs">
                      {pl.perks.map((perk, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 mt-0.5 ${
                              pl.highlight
                                ? "text-[#a3e635]"
                                : "text-emerald-600"
                            }`}
                          />
                          <span
                            className={
                              pl.highlight ? "text-emerald-50" : "text-slate-700"
                            }
                          >
                            {perk}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={waLink(pl.waMsg)}
                    target="_blank"
                    rel="noreferrer"
                    className={`w-full py-3 rounded-xl text-xs font-black text-center inline-flex items-center justify-center gap-1.5 ${
                      pl.highlight ? "btn-toke-primary" : "btn-toke-dark"
                    }`}
                  >
                    <MessageCircle className="w-4 h-4" />
                    {pl.cta}
                  </a>
                </div>
              ))}
            </div>

            {/* Banner complemento Vendia para complejos con kiosco */}
            <div className="rounded-3xl bg-[#071a12] text-white p-5 sm:p-6 border border-emerald-400/25 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
              <div className="space-y-1.5 max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#a3e635]/15 text-[#a3e635] border border-[#a3e635]/30">
                  <Store className="w-3 h-3" />
                  COMBO A&amp;B STUDIO · CANCHAS + KIOSCO
                </span>
                <h3 className="text-base sm:text-lg font-black text-white">
                  ¿Vendes bebidas, snacks o cerveza en tu complejo? Súmale{" "}
                  <span className="text-[#a3e635]">Vendia</span> con descuento.
                </h3>
                <p className="text-xs text-emerald-100/85 leading-relaxed">
                  Conecta tu kiosco a <strong>Vendia</strong> (nuestro sistema
                  de inventario, almacén y registro de ventas de A&amp;B Studio):
                  empieza con el <strong>Plan Kiosco</strong> (Inventario +
                  Ventas) o activa <strong>Vendia Pro</strong> completo con
                  escáner y reportes, ambos con tarifa preferencial por usar
                  Toke.
                </p>
              </div>
              <a
                href={waLink(
                  "Hola A&B Studio, tengo complejo con kiosco y me interesa el combo Toke + Vendia con descuento."
                )}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 px-5 py-3 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                Consultar combo Toke + Vendia
              </a>
            </div>

            <p className="text-center text-xs text-slate-500 max-w-2xl mx-auto">
              Todos los planes incluyen <strong>15 días de prueba gratis</strong>{" "}
              y <strong>0% comisión por reserva</strong>. Pagos en soles por
              Yape, Plin o transferencia; puedes pausar o cancelar antes de tu
              siguiente renovación sin penalidades. Te confirmamos comprobante y
              detalle tributario antes de iniciar tu suscripción.
            </p>
          </div>
        </section>

        {/* SECCIÓN 6: PREGUNTAS FRECUENTES */}
        <section
          id="preguntas"
          className="scroll-mt-20 max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-8"
        >
          <div className="text-center">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-emerald-700">
              PREGUNTAS FRECUENTES
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#071a12] mt-1">
              Dudas comunes de dueños de complejos
            </h2>
          </div>

          <div className="space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={idx}
                  className="toke-card rounded-2xl overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="text-sm font-bold text-[#071a12]">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-emerald-700 shrink-0 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#dce5df] bg-white py-6 px-4 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            © 2026 <strong>Toke</strong> · Un producto de{" "}
            <a
              href="https://abstudio-web.vercel.app"
              target="_blank"
              rel="noreferrer"
              className="text-emerald-700 hover:text-emerald-600 font-bold"
            >
              A&amp;B Studio
            </a>
          </span>
          <span>Trujillo, Perú · Reservas deportivas al toque</span>
        </div>
      </footer>
    </div>
  );
}
