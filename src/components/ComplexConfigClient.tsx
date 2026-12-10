"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeCanvas } from "qrcode.react";
import {
  Check,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Lock,
  MessageCircle,
  Plus,
  Power,
  Save,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { getTokeBrowserClient } from "@/lib/supabase/client";
import { checkComplexAccess } from "@/lib/supabase/auth";
import ComplexAdminShell from "@/components/ComplexAdminShell";
import TokeModal from "@/components/TokeModal";
import CourtIllustration from "@/components/CourtIllustration";
import { SPORT_LABELS, SURFACE_LABELS } from "@/lib/sports";
import {
  compressVoucherImage,
  formatHour12,
  formatSoles,
  safeExternalUrl,
} from "@/lib/time";
import type {
  Complex,
  Court,
  PriceRule,
  SportType,
  SurfaceType,
} from "@/types/database";

interface Props {
  complex: Complex;
  initialCourts: Court[];
  initialRules: PriceRule[];
}

type ConfigTab = "qr" | "courts" | "prices" | "team" | "settings";

const VALID_TABS = new Set<ConfigTab>([
  "qr",
  "courts",
  "prices",
  "team",
  "settings",
]);

interface StaffMemberRow {
  member_id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: "OWNER" | "MANAGER" | "STAFF";
  is_active: boolean;
  created_at: string;
}

const DAY_PILLS = [
  { n: 1, label: "Lun" },
  { n: 2, label: "Mar" },
  { n: 3, label: "Mié" },
  { n: 4, label: "Jue" },
  { n: 5, label: "Vie" },
  { n: 6, label: "Sáb" },
  { n: 0, label: "Dom" },
];

function formatRuleDays(days: number[] | null | undefined): string {
  if (!days || days.length === 0 || days.length === 7) return "Todos los días";
  const set = new Set(days);
  if (
    days.length === 5 &&
    [1, 2, 3, 4, 5].every((d) => set.has(d))
  ) {
    return "Lun a Vie";
  }
  if (days.length === 2 && set.has(6) && set.has(0)) {
    return "Sáb y Dom";
  }
  return DAY_PILLS.filter((p) => set.has(p.n))
    .map((p) => p.label)
    .join(", ");
}

export default function ComplexConfigClient({
  complex,
  initialCourts,
  initialRules,
}: Props) {
  const searchParams = useSearchParams();
  const rawTab = (searchParams.get("tab") || "qr") as ConfigTab;
  const activeTab: ConfigTab = VALID_TABS.has(rawTab) ? rawTab : "qr";

  const [auth, setAuth] = useState<
    "checking" | "unauthenticated" | "unauthorized" | "authorized"
  >("checking");
  const [userRole, setUserRole] = useState<string | null>(null);

  // Equipo / Encargados
  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<"STAFF" | "MANAGER">("STAFF");
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);

  const [publicUrl, setPublicUrl] = useState(
    `https://toke.abstudio.pe/${complex.slug}`
  );
  const [copied, setCopied] = useState(false);
  const qrWrapRef = useRef<HTMLDivElement | null>(null);

  // Datos del complejo
  const [name, setName] = useState(complex.name);
  const [description, setDescription] = useState(complex.description || "");
  const [address, setAddress] = useState(complex.address || "");
  const [district, setDistrict] = useState(complex.district || "");
  const [city, setCity] = useState(complex.city || "Trujillo");
  const [phone, setPhone] = useState(complex.phone || "");
  const [yape, setYape] = useState(complex.yape_number || "");
  const [plin, setPlin] = useState(complex.plin_number || "");
  const [logoUrl, setLogoUrl] = useState(complex.logo_url || "");
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [openTime, setOpenTime] = useState(complex.open_time.slice(0, 5));
  const [closeTime, setCloseTime] = useState(complex.close_time.slice(0, 5));
  const [depositPct, setDepositPct] = useState(
    String(complex.deposit_percentage)
  );
  const [holdMins, setHoldMins] = useState(String(complex.hold_minutes));
  const [blockNextHour, setBlockNextHour] = useState(
    Boolean(complex.block_next_hour)
  );
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Canchas y tarifas
  const [courts, setCourts] = useState<Court[]>(initialCourts);
  const [rules, setRules] = useState<PriceRule[]>(initialRules);

  // Modal cancha
  const [courtModalOpen, setCourtModalOpen] = useState(false);
  const [editingCourt, setEditingCourt] = useState<Court | null>(null);
  const [cName, setCName] = useState("");
  const [cDesc, setCDesc] = useState("");
  const [cSport, setCSport] = useState<SportType>("futbol_7");
  const [cSurface, setCSurface] = useState<SurfaceType>("grass_sintetico");
  const [cLength, setCLength] = useState("40");
  const [cWidth, setCWidth] = useState("20");
  const [cCap, setCCap] = useState("14");
  const [cLight, setCLight] = useState(true);
  const [cRoof, setCRoof] = useState(false);
  const [savingCourt, setSavingCourt] = useState(false);

  // Modal tarifa (crear / editar)
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<PriceRule | null>(null);
  const [rName, setRName] = useState("");
  const [rScope, setRScope] = useState<string>("ALL");
  const [rDays, setRDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [rStart, setRStart] = useState("18:00");
  const [rEnd, setREnd] = useState("23:59");
  const [rPrice, setRPrice] = useState("100");
  const [savingRule, setSavingRule] = useState(false);

  // Modal confirmación de borrado de tarifa
  const [deleteRuleTarget, setDeleteRuleTarget] = useState<PriceRule | null>(
    null
  );
  const [deletingRule, setDeletingRule] = useState(false);

  useEffect(() => {
    let active = true;
    const t = setTimeout(() => {
      if (typeof window !== "undefined") {
        setPublicUrl(`${window.location.origin}/${complex.slug}`);
      }
    }, 0);

    checkComplexAccess(complex.id)
      .then((res) => {
        if (active) {
          setAuth(res.status);
          setUserRole(res.role);
        }
      })
      .catch(() => {
        if (active) setAuth("unauthenticated");
      });

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [complex.id, complex.slug]);

  const loadStaff = useCallback(async () => {
    setLoadingStaff(true);
    try {
      const { data, error } = await getTokeBrowserClient().rpc(
        "list_complex_staff",
        { p_complex_id: complex.id }
      );
      if (error) throw error;
      setStaff((data ?? []) as StaffMemberRow[]);
    } catch {
      // Si el SQL 06 aún no se ha ejecutado, mantener lista vacía sin romper Config
    } finally {
      setLoadingStaff(false);
    }
  }, [complex.id]);

  useEffect(() => {
    if (auth !== "authorized" || userRole === "STAFF" || activeTab !== "team") {
      return;
    }
    const t = setTimeout(() => {
      void loadStaff();
    }, 0);
    return () => clearTimeout(t);
  }, [auth, userRole, activeTab, loadStaff]);

  async function handleCreateInvite(e: React.FormEvent) {
    e.preventDefault();
    if (creatingInvite || inviteName.trim().length < 2) return;
    setCreatingInvite(true);
    setMsg(null);
    try {
      const { data, error } = await getTokeBrowserClient().rpc(
        "create_staff_invite",
        {
          p_complex_id: complex.id,
          p_full_name: inviteName.trim(),
          p_role: inviteRole,
        }
      );
      if (error) throw error;
      const row = Array.isArray(data) ? data[0] : data;
      if (!row?.token) throw new Error("Sin token");
      const url = `${window.location.origin}/invitacion/${row.token}`;
      setInviteLink(url);
      setMsg({
        type: "ok",
        text: `Invitación creada para ${inviteName.trim()}. Envíale el enlace por WhatsApp.`,
      });
    } catch {
      setMsg({
        type: "err",
        text: "No se pudo crear la invitación. Verifica haber ejecutado 06_toke_staff_equipo_y_permisos.sql.",
      });
    } finally {
      setCreatingInvite(false);
    }
  }

  async function handleToggleStaffActive(member: StaffMemberRow) {
    setBusyMemberId(member.member_id);
    setMsg(null);
    try {
      const { error } = await getTokeBrowserClient().rpc(
        "set_staff_member_active",
        {
          p_member_id: member.member_id,
          p_active: !member.is_active,
        }
      );
      if (error) throw error;
      setMsg({
        type: "ok",
        text: !member.is_active
          ? `${member.full_name} reactivado.`
          : `${member.full_name} desactivado. Ya no podrá entrar al panel.`,
      });
      await loadStaff();
    } catch {
      setMsg({ type: "err", text: "No se pudo actualizar el acceso." });
    } finally {
      setBusyMemberId(null);
    }
  }

  const reloadCatalog = useCallback(async () => {
    const supabase = getTokeBrowserClient();
    const [{ data: cData }, { data: rData }] = await Promise.all([
      supabase
        .from("courts")
        .select("*")
        .eq("complex_id", complex.id)
        .order("sort_order", { ascending: true }),
      supabase
        .from("price_rules")
        .select("*")
        .eq("complex_id", complex.id)
        .order("priority", { ascending: false }),
    ]);
    setCourts((cData ?? []) as Court[]);
    setRules((rData ?? []) as PriceRule[]);
  }, [complex.id]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  function handleDownloadQrPoster() {
    const qrCanvas = qrWrapRef.current?.querySelector("canvas");
    if (!qrCanvas) return;

    const w = 1080;
    const h = 1480;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#071a12";
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = "#a3e635";
    ctx.fillRect(0, 0, w, 24);

    ctx.fillStyle = "#a3e635";
    ctx.font = "bold 34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RESERVA TU CANCHA AL TOQUE", w / 2, 130);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 58px system-ui, sans-serif";
    ctx.fillText(name.slice(0, 28), w / 2, 215);

    if (district || address) {
      ctx.fillStyle = "#a7f3d0";
      ctx.font = "600 28px system-ui, sans-serif";
      ctx.fillText(
        [address, district, city].filter(Boolean).join(" · ").slice(0, 48),
        w / 2,
        270
      );
    }

    const cardX = 160;
    const cardY = 330;
    const cardW = 760;
    const cardH = 820;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 44);
    ctx.fill();

    const qrSize = 580;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrCanvas, (w - qrSize) / 2, cardY + 65, qrSize, qrSize);

    ctx.fillStyle = "#071a12";
    ctx.font = "900 36px system-ui, sans-serif";
    ctx.fillText("Escanea con tu cámara", w / 2, cardY + 715);
    ctx.fillStyle = "#15803d";
    ctx.font = "700 26px system-ui, sans-serif";
    ctx.fillText("Elige horario · Yapea tu seña · ¡Listo!", w / 2, cardY + 765);

    ctx.fillStyle = "#d1fae5";
    ctx.font = "600 26px monospace";
    ctx.fillText(publicUrl.replace(/^https?:\/\//, ""), w / 2, 1255);

    ctx.fillStyle = "#a3e635";
    ctx.font = "900 34px system-ui, sans-serif";
    ctx.fillText("TOKE · by A&B Studio", w / 2, 1370);

    const link = document.createElement("a");
    link.download = `cartel-qr-${complex.slug}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function handleLogoUpload(file: File) {
    if (uploadingLogo) return;
    setUploadingLogo(true);
    setMsg(null);
    try {
      const compressed = await compressVoucherImage(file);
      const supabase = getTokeBrowserClient();
      const unique =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}`;
      const ext =
        compressed.type === "image/png"
          ? "png"
          : compressed.type === "image/jpeg"
          ? "jpg"
          : "webp";
      const filePath = `logos/${complex.id}-${unique}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("toke-vouchers")
        .upload(filePath, compressed, {
          contentType: compressed.type || "image/webp",
          upsert: false,
        });
      if (upErr) throw upErr;
      const { data } = supabase.storage
        .from("toke-vouchers")
        .getPublicUrl(filePath);
      setLogoUrl(data.publicUrl);
      setMsg({
        type: "ok",
        text: "Logo subido. Presiona 'Guardar configuración' para aplicarlo.",
      });
    } catch (err) {
      setMsg({
        type: "err",
        text:
          err instanceof Error ? err.message : "No se pudo subir el logo.",
      });
    } finally {
      setUploadingLogo(false);
    }
  }

  const [toggleCourtTarget, setToggleCourtTarget] = useState<Court | null>(
    null
  );
  const [togglingCourt, setTogglingCourt] = useState(false);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4500);
    return () => clearTimeout(t);
  }, [msg]);

  async function handleSaveComplex(e: React.FormEvent) {
    e.preventDefault();
    if (saving || uploadingLogo) return;
    const safeLogo = logoUrl.trim() ? safeExternalUrl(logoUrl) : null;
    if (logoUrl.trim() && !safeLogo) {
      setMsg({ type: "err", text: "La URL del logo debe empezar con https://" });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const { error } = await getTokeBrowserClient()
        .from("complexes")
        .update({
          name: name.trim() || complex.name,
          description: description.trim() || null,
          address: address.trim() || null,
          district: district.trim() || null,
          city: city.trim() || "Trujillo",
          phone: phone.trim() || null,
          yape_number: yape.trim() || null,
          plin_number: plin.trim() || null,
          logo_url: safeLogo,
          open_time: openTime,
          close_time: closeTime,
          deposit_percentage:
            depositPct.trim() === ""
              ? 50
              : Math.min(100, Math.max(0, Number(depositPct) || 0)),
          hold_minutes: Math.min(60, Math.max(5, Number(holdMins) || 10)),
          block_next_hour: blockNextHour,
        })
        .eq("id", complex.id);

      if (error) throw error;
      setMsg({ type: "ok", text: "Datos del complejo guardados." });
    } catch {
      setMsg({ type: "err", text: "No se pudo guardar la configuración." });
    } finally {
      setSaving(false);
    }
  }

  function openNewCourt() {
    setEditingCourt(null);
    setCName("");
    setCDesc("");
    setCSport("futbol_7");
    setCSurface("grass_sintetico");
    setCLength("40");
    setCWidth("20");
    setCCap("14");
    setCLight(true);
    setCRoof(false);
    setCourtModalOpen(true);
  }

  function openEditCourt(c: Court) {
    setEditingCourt(c);
    setCName(c.name);
    setCDesc(c.description || "");
    setCSport(c.sport_type);
    setCSurface(c.surface_type);
    setCLength(c.length_m ? String(c.length_m) : "");
    setCWidth(c.width_m ? String(c.width_m) : "");
    setCCap(c.capacity_players ? String(c.capacity_players) : "");
    setCLight(c.has_lighting);
    setCRoof(c.is_roofed);
    setCourtModalOpen(true);
  }

  async function handleSaveCourt(e: React.FormEvent) {
    e.preventDefault();
    if (savingCourt || !cName.trim()) return;
    setSavingCourt(true);
    setMsg(null);
    try {
      const supabase = getTokeBrowserClient();
      const payload = {
        name: cName.trim(),
        description: cDesc.trim() || null,
        sport_type: cSport,
        surface_type: cSurface,
        length_m: cLength ? Number(cLength) : null,
        width_m: cWidth ? Number(cWidth) : null,
        capacity_players: cCap ? Number(cCap) : null,
        has_lighting: cLight,
        is_roofed: cRoof,
      };

      if (editingCourt) {
        const { error } = await supabase
          .from("courts")
          .update(payload)
          .eq("id", editingCourt.id);
        if (error) throw error;
        setMsg({ type: "ok", text: `Cancha "${payload.name}" actualizada.` });
      } else {
        const nextOrder =
          courts.reduce((m, c) => Math.max(m, c.sort_order || 0), 0) + 1;
        const { error } = await supabase.from("courts").insert({
          ...payload,
          complex_id: complex.id,
          sort_order: nextOrder,
          is_active: true,
        });
        if (error) throw error;
        setMsg({ type: "ok", text: `Cancha "${payload.name}" creada.` });
      }
      setCourtModalOpen(false);
      await reloadCatalog();
    } catch {
      setMsg({ type: "err", text: "No se pudo guardar la cancha." });
    } finally {
      setSavingCourt(false);
    }
  }

  async function handleToggleCourt(c: Court) {
    setTogglingCourt(true);
    try {
      const { error } = await getTokeBrowserClient()
        .from("courts")
        .update({ is_active: !c.is_active })
        .eq("id", c.id);
      if (error) throw error;
      setToggleCourtTarget(null);
      setMsg({
        type: "ok",
        text: !c.is_active
          ? `"${c.name}" activada en tu web.`
          : `"${c.name}" ocultada temporalmente. Las reservas previas siguen vigentes.`,
      });
      await reloadCatalog();
    } catch {
      setMsg({ type: "err", text: "No se pudo cambiar el estado." });
    } finally {
      setTogglingCourt(false);
    }
  }

  function openNewRule() {
    setEditingRule(null);
    setRName("");
    setRScope("ALL");
    setRDays([0, 1, 2, 3, 4, 5, 6]);
    setRStart("18:00");
    setREnd("23:59");
    setRPrice("100");
    setRuleModalOpen(true);
  }

  function openEditRule(r: PriceRule) {
    setEditingRule(r);
    setRName(r.name);
    setRScope(
      r.court_id
        ? `court:${r.court_id}`
        : r.sport_type
        ? `sport:${r.sport_type}`
        : "ALL"
    );
    setRDays(r.days_of_week || [0, 1, 2, 3, 4, 5, 6]);
    setRStart(r.start_time.slice(0, 5));
    setREnd(r.end_time.slice(0, 5));
    setRPrice(String(r.price_per_hour));
    setRuleModalOpen(true);
  }

  async function handleSaveRule(e: React.FormEvent) {
    e.preventDefault();
    if (savingRule || !rName.trim()) return;
    if (rDays.length === 0) {
      setMsg({
        type: "err",
        text: "Selecciona al menos un día de la semana para la tarifa.",
      });
      return;
    }
    setSavingRule(true);
    setMsg(null);
    try {
      const isCourt = rScope.startsWith("court:");
      const isSport = rScope.startsWith("sport:");
      const payload = {
        court_id: isCourt ? rScope.replace("court:", "") : null,
        sport_type: isSport ? (rScope.replace("sport:", "") as SportType) : null,
        name: rName.trim(),
        days_of_week: rDays,
        start_time: rStart,
        end_time: rEnd,
        price_per_hour: Math.max(0, Number(rPrice) || 0),
        priority: isCourt ? 20 : isSport ? 10 : 5,
      };

      const supabase = getTokeBrowserClient();
      if (editingRule) {
        const { error } = await supabase
          .from("price_rules")
          .update(payload)
          .eq("id", editingRule.id);
        if (error) throw error;
        setMsg({ type: "ok", text: "Tarifa actualizada correctamente." });
      } else {
        const { error } = await supabase.from("price_rules").insert({
          ...payload,
          complex_id: complex.id,
          is_active: true,
        });
        if (error) throw error;
        setMsg({ type: "ok", text: "Tarifa agregada correctamente." });
      }
      setRuleModalOpen(false);
      await reloadCatalog();
    } catch {
      setMsg({
        type: "err",
        text: "No se pudo guardar la tarifa (verifica que hora fin > hora inicio).",
      });
    } finally {
      setSavingRule(false);
    }
  }

  async function handleConfirmDeleteRule() {
    if (!deleteRuleTarget || deletingRule) return;
    setDeletingRule(true);
    try {
      const { error } = await getTokeBrowserClient()
        .from("price_rules")
        .delete()
        .eq("id", deleteRuleTarget.id);
      if (error) throw error;
      setDeleteRuleTarget(null);
      setMsg({ type: "ok", text: "Tarifa eliminada." });
      await reloadCatalog();
    } catch {
      setMsg({ type: "err", text: "No se pudo eliminar la tarifa." });
    } finally {
      setDeletingRule(false);
    }
  }

  if (auth === "checking") {
    return (
      <div className="min-h-screen bg-[#f4f7f4] text-slate-500 flex items-center justify-center text-sm font-mono">
        Cargando configuración...
      </div>
    );
  }

  if (auth !== "authorized") {
    return (
      <main
        id="contenido-principal"
        className="min-h-screen bg-[#f4f7f4] text-[#071a12] flex items-center justify-center px-4"
      >
        <div className="toke-card max-w-sm w-full rounded-3xl p-6 text-center space-y-4">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <h1 className="text-lg font-extrabold">Acceso restringido</h1>
          <Link
            href="/login"
            className="block w-full py-3 rounded-xl text-sm font-black btn-toke-dark"
          >
            Iniciar sesión
          </Link>
        </div>
      </main>
    );
  }

  if (userRole === "STAFF") {
    return (
      <ComplexAdminShell
        complexId={complex.id}
        slug={complex.slug}
        complexName={name}
        active="agenda"
        userRole={userRole}
      >
        <div className="toke-card max-w-md mx-auto rounded-3xl p-7 text-center space-y-4 mt-8">
          <Lock className="w-8 h-8 text-emerald-700 mx-auto" />
          <h1 className="text-lg font-extrabold text-[#071a12]">
            Sección solo para el dueño
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            Tu cuenta tiene rol de <strong>Encargado</strong>. Puedes gestionar
            la Agenda, escanear QR, validar Yape y cobrar saldos desde tu panel
            diario.
          </p>
          <Link
            href={`/${complex.slug}/panel`}
            className="inline-block px-5 py-3 rounded-xl text-xs font-black btn-toke-primary"
          >
            Volver a Agenda del día
          </Link>
        </div>
      </ComplexAdminShell>
    );
  }

  return (
    <ComplexAdminShell
      complexId={complex.id}
      slug={complex.slug}
      complexName={name}
      active={activeTab}
      userRole={userRole}
    >
      {/* Toast flotante descartable */}
      {msg && (
        <div
          role="status"
          className={`fixed top-4 right-4 left-4 sm:left-auto z-50 sm:max-w-sm px-4 py-3 rounded-2xl text-xs font-bold border shadow-xl flex items-start justify-between gap-3 ${
            msg.type === "ok"
              ? "bg-[#071a12] border-[#a3e635]/50 text-[#a3e635]"
              : "bg-rose-600 border-rose-400 text-white"
          }`}
        >
          <span className="leading-snug">{msg.text}</span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            aria-label="Cerrar aviso"
            className="shrink-0 opacity-80 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Sub-navegación móvil para saltar entre QR, Canchas, Tarifas, Equipo y Ajustes */}
        <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { key: "qr", label: "Mi QR" },
              { key: "courts", label: "Canchas" },
              { key: "prices", label: "Tarifas" },
              { key: "team", label: "Equipo" },
              { key: "settings", label: "Datos & Pagos" },
            ] as const
          ).map((t) => (
            <Link
              key={t.key}
              href={`/${complex.slug}/config?tab=${t.key}`}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                activeTab === t.key
                  ? "bg-[#071a12] border-[#071a12] text-[#a3e635]"
                  : "bg-white border-[#dce5df] text-slate-600"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </div>

        {/* SECCIÓN: MI QR & CARTEL */}
        {activeTab === "qr" && (
          <div className="space-y-6">
            <div>
              <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                CANAL DE RESERVAS DIRECTO
              </p>
              <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
                Mi QR &amp; Cartel Imprimible
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Descarga tu afiche con código QR para pegarlo en la entrada o
                envía tu enlace exclusivo por WhatsApp.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 rounded-3xl bg-[#071a12] text-white p-6 sm:p-8 space-y-5 text-center shadow-xl">
                <div>
                  <p className="text-[11px] font-mono uppercase text-[#a3e635]">
                    ESCANEA Y RESERVA AL TOQUE
                  </p>
                  <h2 className="text-xl font-black mt-1">{name}</h2>
                </div>

                <div
                  ref={qrWrapRef}
                  className="inline-block p-4 rounded-2xl bg-white shadow-md"
                >
                  <QRCodeCanvas value={publicUrl} size={220} level="H" />
                </div>

                <p className="text-xs font-mono text-emerald-200 break-all bg-[#0e2b1e] rounded-xl px-3.5 py-2.5">
                  {publicUrl}
                </p>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadQrPoster}
                    className="w-full py-3.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    Descargar Cartel QR listo para imprimir (PNG)
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="py-2.5 rounded-xl text-xs font-bold bg-[#0e2b1e] hover:bg-[#163d2b] text-white border border-emerald-400/20 inline-flex items-center justify-center gap-1.5"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#a3e635]" />
                          ¡Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copiar enlace
                        </>
                      )}
                    </button>
                    <Link
                      href={`/${complex.slug}`}
                      target="_blank"
                      className="py-2.5 rounded-xl text-xs font-bold bg-[#0e2b1e] hover:bg-[#163d2b] text-white border border-emerald-400/20 inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Ver como cliente
                    </Link>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 toke-card rounded-3xl p-6 space-y-4">
                <h2 className="text-base font-extrabold text-[#071a12]">
                  Dónde usarlo para llenar más turnos
                </h2>
                <ul className="space-y-3 text-xs text-slate-600 leading-relaxed">
                  <li>
                    <strong className="text-[#071a12]">
                      1. En la puerta y recepción:
                    </strong>{" "}
                    imprime el cartel PNG en hoja A4 o cúbrelo con mica para que
                    los jugadores que salen ya separen su partido de la próxima
                    semana.
                  </li>
                  <li>
                    <strong className="text-[#071a12]">
                      2. Mensaje de bienvenida en WhatsApp Business:
                    </strong>{" "}
                    pega tu link en tu respuesta automática para que cuando te
                    escriban <em>&ldquo;¿hay cancha hoy?&rdquo;</em>, vean tus
                    horarios libres al segundo.
                  </li>
                  <li>
                    <strong className="text-[#071a12]">
                      3. Bio de Instagram y Facebook:
                    </strong>{" "}
                    coloca tu link en el perfil del complejo para recibir
                    reservas de noche sin contestar DMs.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* SECCIÓN: CANCHAS */}
        {activeTab === "courts" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  CAMPOS DEPORTIVOS
                </p>
                <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
                  Mis Canchas ({courts.length})
                </h1>
              </div>
              <button
                type="button"
                onClick={openNewCourt}
                className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva cancha
              </button>
            </div>

            {courts.length === 0 ? (
              <div className="toke-card rounded-3xl p-8 text-center space-y-3">
                <p className="text-sm font-extrabold text-[#071a12]">
                  Aún no tienes canchas creadas
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Agrega tu primera cancha de grass sintético o losa para que
                  tus clientes puedan verla y reservar desde tu QR.
                </p>
                <button
                  type="button"
                  onClick={openNewCourt}
                  className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Crear primera cancha
                </button>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courts.map((c) => (
                <div
                  key={c.id}
                  className={`toke-card rounded-3xl p-4 flex items-center gap-4 ${
                    c.is_active ? "" : "opacity-60"
                  }`}
                >
                  <CourtIllustration
                    sportType={c.sport_type}
                    surfaceType={c.surface_type}
                    lengthM={c.length_m}
                    widthM={c.width_m}
                    className="w-20 h-32 rounded-2xl shrink-0 shadow-sm"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-extrabold text-sm text-[#071a12] truncate">
                        {c.name}
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          c.is_active
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {c.is_active ? "Activa" : "Oculta"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {SPORT_LABELS[c.sport_type]} ·{" "}
                      {SURFACE_LABELS[c.surface_type]}
                    </p>
                    {c.description && (
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {c.description}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => openEditCourt(c)}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold btn-toke-secondary inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (c.is_active) {
                            setToggleCourtTarget(c);
                          } else {
                            void handleToggleCourt(c);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1"
                      >
                        <Power className="w-3 h-3" />
                        {c.is_active ? "Desactivar" : "Activar"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* SECCIÓN: TARIFAS */}
        {activeTab === "prices" && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  PRECIOS AUTOMÁTICOS
                </p>
                <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
                  Tarifas Día / Noche ({rules.length})
                </h1>
              </div>
              <button
                type="button"
                onClick={openNewRule}
                className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Nueva tarifa
              </button>
            </div>

            <p className="text-xs text-slate-600 bg-white border border-[#dce5df] rounded-2xl px-4 py-2.5">
              <strong>¿Cómo aplica?</strong> Si creas una tarifa para una
              cancha específica, esa manda sobre la tarifa general en el mismo
              horario.
            </p>

            {rules.length === 0 ? (
              <div className="toke-card rounded-3xl p-8 text-center space-y-3">
                <p className="text-sm font-extrabold text-[#071a12]">
                  Aún no tienes tarifas configuradas
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Crea tus precios de día y noche (con luz LED) para que Toke
                  calcule automáticamente el total y la seña de cada reserva.
                </p>
                <button
                  type="button"
                  onClick={openNewRule}
                  className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Crear primera tarifa
                </button>
              </div>
            ) : (
            <div className="space-y-2.5">
              {rules.map((r) => {
                const court = courts.find((c) => c.id === r.court_id);
                return (
                  <div
                    key={r.id}
                    className="toke-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-extrabold text-sm text-[#071a12]">
                        {r.name}
                      </p>
                      <p className="text-slate-500 mt-0.5">
                        {court
                          ? `Cancha: ${court.name}`
                          : r.sport_type
                          ? `Deporte: ${SPORT_LABELS[r.sport_type]}`
                          : "Todas las canchas"}{" "}
                        · <strong>{formatRuleDays(r.days_of_week)}</strong> ·{" "}
                        {formatHour12(r.start_time)} –{" "}
                        {formatHour12(r.end_time)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-base font-black text-emerald-700 mr-2">
                        {formatSoles(r.price_per_hour)}/h
                      </span>
                      <button
                        type="button"
                        onClick={() => openEditRule(r)}
                        aria-label="Editar tarifa"
                        className="p-2 rounded-lg btn-toke-secondary"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteRuleTarget(r)}
                        aria-label="Eliminar tarifa"
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* SECCIÓN: EQUIPO / ENCARGADOS */}
        {activeTab === "team" && (
          <div className="space-y-5 max-w-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                  CONTROL DE PERSONAL Y PERMISOS
                </p>
                <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
                  Equipo y Encargados ({staff.length})
                </h1>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInviteName("");
                  setInviteRole("STAFF");
                  setInviteLink(null);
                  setCopiedInvite(false);
                  setInviteOpen(true);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                Invitar encargado
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-[#dce5df] p-4 text-xs text-slate-600 space-y-1">
              <p className="font-bold text-[#071a12] inline-flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-700" />
                Permisos protegidos en base de datos
              </p>
              <p>
                Un <strong>Encargado</strong> solo puede operar la{" "}
                <strong>Agenda, escanear QR, validar Yape y cobrar saldos</strong>
                . No puede cambiar tu número de Yape, tarifas ni canchas, y
                puedes quitarle el acceso en 1 toque cuando quieras.
              </p>
            </div>

            {loadingStaff ? (
              <div className="toke-card rounded-3xl p-8 text-center text-xs text-slate-500">
                Cargando equipo...
              </div>
            ) : staff.length === 0 ? (
              <div className="toke-card rounded-3xl p-8 text-center text-xs text-slate-500">
                Aún no hay encargados registrados. Usa{" "}
                <strong>+ Invitar encargado</strong> para enviar un enlace por
                WhatsApp.
              </div>
            ) : (
              <div className="space-y-2.5">
                {staff.map((m) => (
                  <div
                    key={m.member_id}
                    className={`toke-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs ${
                      m.is_active ? "" : "opacity-60"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-extrabold text-sm text-[#071a12]">
                          {m.full_name}
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            m.role === "OWNER"
                              ? "bg-[#071a12] text-[#a3e635] border-[#071a12]"
                              : m.role === "MANAGER"
                              ? "bg-sky-50 text-sky-800 border-sky-200"
                              : "bg-emerald-50 text-emerald-800 border-emerald-200"
                          }`}
                        >
                          {m.role === "OWNER"
                            ? "Dueño"
                            : m.role === "MANAGER"
                            ? "Administrador"
                            : "Encargado"}
                        </span>
                        {!m.is_active && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                            Desactivado
                          </span>
                        )}
                      </div>
                      {m.email && (
                        <p className="text-slate-500 font-mono mt-0.5">
                          {m.email}
                        </p>
                      )}
                    </div>

                    {m.role !== "OWNER" && (
                      <button
                        type="button"
                        disabled={busyMemberId === m.member_id}
                        onClick={() => void handleToggleStaffActive(m)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1 disabled:opacity-50 ${
                          m.is_active
                            ? "bg-rose-50 hover:bg-rose-100 border-rose-200 text-rose-700"
                            : "bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-800"
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        {m.is_active ? "Desactivar" : "Reactivar"}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECCIÓN: DATOS & PAGOS */}
        {activeTab === "settings" && (
          <div className="space-y-5 max-w-2xl">
            <div>
              <p className="text-[11px] font-mono font-bold text-emerald-700 uppercase">
                CONFIGURACIÓN GENERAL
              </p>
              <h1 className="text-2xl font-black text-[#071a12] mt-0.5">
                Datos del Complejo &amp; Pagos
              </h1>
            </div>

            <form
              onSubmit={handleSaveComplex}
              className="toke-card rounded-3xl p-5 sm:p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre del complejo
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dirección
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Distrito
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción breve
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número Yape
                  </label>
                  <input
                    type="tel"
                    value={yape}
                    onChange={(e) => setYape(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número Plin
                  </label>
                  <input
                    type="tel"
                    value={plin}
                    onChange={(e) => setPlin(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Abre (Perú)
                  </label>
                  <input
                    type="time"
                    value={openTime}
                    onChange={(e) => setOpenTime(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Cierra
                  </label>
                  <input
                    type="time"
                    value={closeTime}
                    onChange={(e) => setCloseTime(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Seña (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={depositPct}
                    onChange={(e) => setDepositPct(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Minutos para yapear
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    value={holdMins}
                    onChange={(e) => setHoldMins(e.target.value)}
                    className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
                  />
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Tiempo que se guarda el turno mientras sube su captura.
                  </p>
                </div>
              </div>

              {/* Opción auto-gestionable: bloquear hora siguiente tras cada reserva */}
              <label className="flex items-start gap-3 p-4 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blockNextHour}
                  onChange={(e) => setBlockNextHour(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                <span className="space-y-0.5">
                  <span className="block text-xs font-extrabold text-[#071a12]">
                    Dejar 1 hora libre bloqueada después de cada reserva
                  </span>
                  <span className="block text-[11px] text-slate-600 leading-relaxed">
                    Si lo activas, cuando un grupo alquile por ejemplo de{" "}
                    <strong>4:00 a 5:00 pm</strong>, la hora siguiente (
                    <strong>5:00 a 6:00 pm</strong>) quedará bloqueada
                    automáticamente para limpieza, descanso o salida sin atrasos.
                  </span>
                </span>
              </label>

              {/* Logo propio del complejo */}
              <div className="p-4 rounded-2xl bg-[#f4f7f4] border border-[#dce5df] flex flex-wrap items-center gap-4">
                <div className="relative w-14 h-14 rounded-2xl bg-[#071a12] border border-emerald-900 overflow-hidden flex items-center justify-center shrink-0">
                  {safeExternalUrl(logoUrl) ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={safeExternalUrl(logoUrl)!}
                      alt={name}
                      className="w-full h-full object-cover bg-white"
                    />
                  ) : (
                    <span className="text-[10px] font-mono text-emerald-300">
                      SIN LOGO
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="text-xs font-bold text-[#071a12]">
                    Logo propio de tu complejo (opcional)
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Si subes tu escudo o logo, reemplaza al ícono de Toke en tu
                    portal público de reservas.
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <label
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold btn-toke-secondary inline-flex items-center gap-1.5 ${
                        uploadingLogo
                          ? "opacity-50 cursor-not-allowed"
                          : "cursor-pointer"
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-700" />
                      {uploadingLogo ? "Subiendo..." : "Subir logo"}
                      <input
                        type="file"
                        disabled={uploadingLogo}
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = "";
                          if (f) handleLogoUpload(f);
                        }}
                      />
                    </label>
                    {logoUrl && (
                      <button
                        type="button"
                        onClick={() => setLogoUrl("")}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving || uploadingLogo}
                className="px-5 py-3 rounded-xl text-xs font-black btn-toke-primary inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Guardando..." : "Guardar configuración"}
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Modal Cancha */}
      <TokeModal
        open={courtModalOpen}
        onClose={() => setCourtModalOpen(false)}
        busy={savingCourt}
        title={editingCourt ? "Editar cancha" : "Nueva cancha"}
        subtitle="Se mostrará con su ilustración vertical en tu portal público."
      >
        <form onSubmit={handleSaveCourt} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre de la cancha *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Cancha 3 — Fútbol 7"
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Deporte
              </label>
              <select
                value={cSport}
                onChange={(e) => setCSport(e.target.value as SportType)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
              >
                {Object.entries(SPORT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Superficie
              </label>
              <select
                value={cSurface}
                onChange={(e) => setCSurface(e.target.value as SurfaceType)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
              >
                {Object.entries(SURFACE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Largo (m)
              </label>
              <input
                type="number"
                value={cLength}
                onChange={(e) => setCLength(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ancho (m)
              </label>
              <input
                type="number"
                value={cWidth}
                onChange={(e) => setCWidth(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jugadores
              </label>
              <input
                type="number"
                value={cCap}
                onChange={(e) => setCCap(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Descripción
            </label>
            <textarea
              rows={2}
              placeholder="Grass importado, mallas nuevas, banca techada..."
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div className="flex gap-5 text-xs font-semibold text-slate-700">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={cLight}
                onChange={(e) => setCLight(e.target.checked)}
              />
              Reflectores LED
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={cRoof}
                onChange={(e) => setCRoof(e.target.checked)}
              />
              Techada
            </label>
          </div>
          <button
            type="submit"
            disabled={savingCourt}
            className="w-full py-3 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50"
          >
            {savingCourt ? "Guardando..." : "Guardar cancha"}
          </button>
        </form>
      </TokeModal>

      {/* Modal Tarifa */}
      <TokeModal
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        busy={savingRule}
        title={editingRule ? "Editar tarifa horaria" : "Nueva tarifa horaria"}
        subtitle="Define precios por bloque horario y días de la semana."
      >
        <form onSubmit={handleSaveRule} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nombre de la tarifa *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Fútbol 7 — Noche Fin de Semana"
              value={rName}
              onChange={(e) => setRName(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Aplica a
            </label>
            <select
              value={rScope}
              onChange={(e) => setRScope(e.target.value)}
              className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-xs text-slate-900"
            >
              <option value="ALL">Todas las canchas</option>
              {Object.entries(SPORT_LABELS).map(([k, v]) => (
                <option key={`sport:${k}`} value={`sport:${k}`}>
                  Deporte: {v}
                </option>
              ))}
              {courts.map((c) => (
                <option key={`court:${c.id}`} value={`court:${c.id}`}>
                  Cancha: {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Días aplicables
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_PILLS.map((d) => {
                const active = rDays.includes(d.n);
                return (
                  <button
                    key={d.n}
                    type="button"
                    onClick={() =>
                      setRDays((prev) =>
                        prev.includes(d.n)
                          ? prev.filter((x) => x !== d.n)
                          : [...prev, d.n]
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      active
                        ? "bg-[#071a12] text-[#a3e635] border-[#071a12]"
                        : "bg-white text-slate-600 border-slate-200"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Inicio
              </label>
              <input
                type="time"
                value={rStart}
                onChange={(e) => setRStart(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fin
              </label>
              <input
                type="time"
                value={rEnd}
                onChange={(e) => setREnd(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                S/ por hora
              </label>
              <input
                type="number"
                min="0"
                required
                value={rPrice}
                onChange={(e) => setRPrice(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2 text-base sm:text-sm text-slate-900"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingRule}
            className="w-full py-3 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50"
          >
            {savingRule ? "Guardando..." : "Guardar tarifa"}
          </button>
        </form>
      </TokeModal>

      {/* Modal Confirmar Desactivar Cancha */}
      <TokeModal
        open={Boolean(toggleCourtTarget)}
        onClose={() => setToggleCourtTarget(null)}
        busy={togglingCourt}
        title={`¿Ocultar "${toggleCourtTarget?.name || ""}"?`}
        subtitle="Dejará de aparecer en tu link público, pero las reservas ya registradas seguirán vigentes en tu agenda."
        maxWidthClass="max-w-sm"
      >
        <div className="flex gap-2">
          <button
            type="button"
            disabled={togglingCourt}
            onClick={() => setToggleCourtTarget(null)}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={togglingCourt}
            onClick={() =>
              toggleCourtTarget && void handleToggleCourt(toggleCourtTarget)
            }
            className="flex-1 py-2.5 rounded-xl text-xs font-extrabold bg-amber-400 hover:bg-amber-500 text-[#071a12] disabled:opacity-50"
          >
            {togglingCourt ? "Ocultando..." : "Sí, ocultar cancha"}
          </button>
        </div>
      </TokeModal>

      {/* Modal Invitar Encargado / Empleado */}
      <TokeModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        busy={creatingInvite}
        title="Invitar a tu equipo"
        subtitle="Genera un enlace único (válido 7 días) para que tu encargado cree su cuenta."
        maxWidthClass="max-w-md"
      >
        {inviteLink ? (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <p className="font-bold text-emerald-950">
                ¡Enlace listo para {inviteName}!
              </p>
              <p className="font-mono text-[11px] break-all text-emerald-900 bg-white rounded-xl p-2.5 border border-emerald-200">
                {inviteLink}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(inviteLink);
                    setCopiedInvite(true);
                    setTimeout(() => setCopiedInvite(false), 1800);
                  } catch {
                    // ignore
                  }
                }}
                className="flex-1 py-2.5 rounded-xl font-bold btn-toke-secondary inline-flex items-center justify-center gap-1.5"
              >
                {copiedInvite ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" />
                    ¡Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    Copiar enlace
                  </>
                )}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Hola ${inviteName}, te invito a unirte al panel de ${name} en Toke. Entra a este enlace para crear tu acceso: ${inviteLink}`
                )}`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2.5 rounded-xl font-black btn-toke-primary inline-flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar por WhatsApp
              </a>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateInvite} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre del encargado *
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Luis Paredes (Turno noche)"
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                className="w-full rounded-xl bg-white border border-slate-300 px-3.5 py-2.5 text-base sm:text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nivel de acceso
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInviteRole("STAFF")}
                  className={`p-3 rounded-2xl border text-left transition ${
                    inviteRole === "STAFF"
                      ? "bg-[#071a12] border-[#071a12] text-white"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <p className="text-xs font-extrabold">Encargado</p>
                  <p
                    className={`text-[10px] mt-0.5 ${
                      inviteRole === "STAFF"
                        ? "text-emerald-200"
                        : "text-slate-500"
                    }`}
                  >
                    Agenda, QR y cobros. No cambia Yape ni precios.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setInviteRole("MANAGER")}
                  className={`p-3 rounded-2xl border text-left transition ${
                    inviteRole === "MANAGER"
                      ? "bg-[#071a12] border-[#071a12] text-white"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <p className="text-xs font-extrabold">Administrador</p>
                  <p
                    className={`text-[10px] mt-0.5 ${
                      inviteRole === "MANAGER"
                        ? "text-emerald-200"
                        : "text-slate-500"
                    }`}
                  >
                    Acceso completo a canchas, tarifas y caja.
                  </p>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingInvite}
              className="w-full py-3 rounded-xl text-sm font-black btn-toke-primary disabled:opacity-50"
            >
              {creatingInvite
                ? "Generando enlace..."
                : "Generar link de invitación"}
            </button>
          </form>
        )}
      </TokeModal>

      {/* Modal Confirmar Eliminar Tarifa */}
      <TokeModal
        open={Boolean(deleteRuleTarget)}
        onClose={() => {
          if (!deletingRule) setDeleteRuleTarget(null);
        }}
        busy={deletingRule}
        title="¿Eliminar esta tarifa?"
        subtitle={deleteRuleTarget?.name}
        maxWidthClass="max-w-sm"
      >
        <div className="flex gap-2">
          <button
            type="button"
            disabled={deletingRule}
            onClick={() => setDeleteRuleTarget(null)}
            className="flex-1 py-2.5 rounded-xl text-xs font-semibold btn-toke-secondary disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={deletingRule}
            onClick={handleConfirmDeleteRule}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50"
          >
            {deletingRule ? "Eliminando..." : "Sí, eliminar"}
          </button>
        </div>
      </TokeModal>
    </ComplexAdminShell>
  );
}
