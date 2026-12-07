"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Download,
  FileDown,
  FileText,
  Gamepad2,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageOpen,
  PackagePlus,
  Pencil,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  Upload,
  UserCog,
  Users,
  Warehouse,
} from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";

type View = "inicio" | "estoque" | "armarios" | "movimentar" | "agenda" | "documentos" | "arquivados" | "sobre";

type Item = {
  id: number;
  name: string;
  category: string;
  cabinetNumber: number | null;
  quantity: number;
  unitType: "unidade" | "caixa" | "pacote";
  consumable: boolean;
  minStock: number;
  archivedAt: number | null;
  createdAt: number;
  updatedAt: number;
};

type Movement = {
  id: number;
  itemId: number | null;
  itemName: string;
  action: string;
  quantity: number;
  cabinetNumber: number | null;
  sector: string | null;
  recipient: string | null;
  notes: string | null;
  actorName: string;
  createdAt: number;
};

type CurrentUser = { id: number; name: string; username: string; role: "administrador" | "operador" };

type Visit = {
  id: number;
  visitDate: string;
  startTime: string;
  endTime: string;
  institution: string;
  responsible: string;
  visitors: number;
  status: "agendada" | "realizada" | "cancelada";
  notes: string | null;
  createdAt: number;
  updatedAt: number;
};

type Cabinet = { number: number; createdAt: number };

function quantityLabel(quantity: number, unitType: Item["unitType"]) {
  const labels = unitType === "caixa" ? ["caixa", "caixas"] : unitType === "pacote" ? ["pacote", "pacotes"] : ["unidade", "unidades"];
  return `${quantity} ${quantity === 1 ? labels[0] : labels[1]}`;
}

type DataSet = { items: Item[]; movements: Movement[]; visits: Visit[]; cabinets: Cabinet[] };

const emptyData: DataSet = { items: [], movements: [], visits: [], cabinets: [] };
const monthNames = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const weekNames = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const navItems: { value: View; label: string; icon: typeof LayoutDashboard }[] = [
  { value: "inicio", label: "Visão geral", icon: LayoutDashboard },
  { value: "estoque", label: "Estoque", icon: Boxes },
  { value: "armarios", label: "Armários", icon: Warehouse },
  { value: "movimentar", label: "Registrar saída", icon: ArrowUpFromLine },
  { value: "agenda", label: "Agenda de visitas", icon: CalendarDays },
  { value: "documentos", label: "Documentos de Estagiário", icon: FileText },
  { value: "arquivados", label: "Arquivados", icon: Archive },
  { value: "sobre", label: "Sobre o Sistema", icon: Info },
];

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDate(value: string) {
  return new Date(`${value}T12:00:00`);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
    .format(parseDate(value))
    .replace(" de ", " ");
}

function formatDateTime(value: number) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

function todayLabel() {
  const value = new Intl.DateTimeFormat("pt-BR", {
    weekday: "long", day: "numeric", month: "long",
  }).format(new Date());
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function statusLabel(status: Visit["status"]) {
  return { agendada: "Agendada", realizada: "Realizada", cancelada: "Cancelada" }[status];
}

async function postAction(payload: Record<string, unknown>) {
  const response = await fetch("/api/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = (await response.json()) as { error?: string; message?: string };
  if (response.status === 401) window.location.assign("/");
  if (!response.ok) throw new Error(result.error || "Não foi possível concluir a ação.");
  return result;
}

function EmptyState({ icon: Icon, title, text }: { icon: typeof Boxes; title: string; text: string }) {
  return (
    <div className="empty-state">
      <span className="empty-icon"><Icon /></span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, detail, tone = "cyan" }: {
  icon: typeof Boxes; label: string; value: string | number; detail: string; tone?: "cyan" | "amber" | "violet" | "red";
}) {
  return (
    <article className={`stat-card tone-${tone}`}>
      <div className="stat-top"><span className="stat-icon"><Icon /></span><span>{label}</span></div>
      <strong>{value}</strong>
      <p>{detail}</p>
    </article>
  );
}

export default function Dashboard({ user }: { user: CurrentUser }) {
  const [view, setView] = useState<View>("inicio");
  const [data, setData] = useState<DataSet>(emptyData);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [cabinetQuery, setCabinetQuery] = useState("");
  const [itemDialog, setItemDialog] = useState(false);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [itemConsumable, setItemConsumable] = useState(true);
  const [archiveTarget, setArchiveTarget] = useState<Item | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Item | null>(null);
  const [cabinetDialog, setCabinetDialog] = useState(false);
  const [visitDialog, setVisitDialog] = useState(false);
  const [editingVisit, setEditingVisit] = useState<Visit | null>(null);
  const [visitStatus, setVisitStatus] = useState<Visit["status"]>("agendada");
  const [monthCursor, setMonthCursor] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const [renderTime] = useState(() => Date.now());
  const isAdmin = user.role === "administrador";
  const initials = user.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toLocaleUpperCase("pt-BR");

  const loadData = useCallback(async (showSuccess = false) => {
    try {
      setLoadError("");
      const response = await fetch("/api/data", { cache: "no-store" });
      const result = (await response.json()) as DataSet & { error?: string };
      if (response.status === 401) { window.location.assign("/"); return; }
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar os dados.");
      setData({ items: result.items ?? [], movements: result.movements ?? [], visits: result.visits ?? [], cabinets: result.cabinets ?? [] });
      if (showSuccess) toast.success("Dados atualizados.");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Não foi possível carregar os dados.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadData(), 0);
    return () => window.clearTimeout(timer);
  }, [loadData]);

  useEffect(() => {
    type WebTool = {
      name: string;
      title: string;
      description: string;
      inputSchema: object;
      annotations: { readOnlyHint: boolean; untrustedContentHint: boolean };
      execute: (input: Record<string, unknown>) => Promise<unknown>;
    };
    const doc = document as Document & {
      modelContext?: { registerTool: (tool: WebTool, options?: { signal?: AbortSignal }) => void | Promise<void> };
    };
    if (!doc.modelContext?.registerTool) return;
    const lifecycle = new AbortController();
    const register = async (tool: WebTool) => {
      try { await doc.modelContext?.registerTool(tool, { signal: lifecycle.signal }); } catch { /* recurso opcional */ }
    };
    void register({
      name: "create_ceicim_visit",
      title: "Agendar visita ao CEICIM",
      description: "Cria uma visita na agenda do CEICIM e atualiza a interface.",
      inputSchema: {
        type: "object",
        properties: {
          visitDate: { type: "string", description: "Data no formato AAAA-MM-DD" },
          startTime: { type: "string", description: "Horário inicial HH:MM" },
          endTime: { type: "string", description: "Horário final HH:MM" },
          institution: { type: "string" },
          responsible: { type: "string" },
          visitors: { type: "integer", minimum: 1 },
          notes: { type: "string" },
        },
        required: ["visitDate", "startTime", "endTime", "institution", "responsible", "visitors"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      execute: async (input) => {
        const result = await postAction({ action: "create_visit", status: "agendada", ...input });
        await loadData();
        return { success: true, message: result.message };
      },
    });
    void register({
      name: "record_inventory_movement",
      title: "Registrar saída de estoque",
      description: "Registra a saída de um item existente no estoque do CEICIM.",
      inputSchema: {
        type: "object",
        properties: {
          itemId: { type: "integer" },
          quantity: { type: "integer", minimum: 1 },
          sector: { type: "string" },
          recipient: { type: "string" },
          notes: { type: "string" },
        },
        required: ["itemId", "quantity", "sector", "recipient", "notes"],
        additionalProperties: false,
      },
      annotations: { readOnlyHint: false, untrustedContentHint: false },
      execute: async (input) => {
        const result = await postAction({ action: "movement", type: "saida", ...input });
        await loadData();
        return { success: true, message: result.message };
      },
    });
    return () => lifecycle.abort();
  }, [loadData]);

  const activeItems = useMemo(() => data.items.filter((item) => !item.archivedAt), [data.items]);
  const archivedItems = useMemo(() => data.items.filter((item) => item.archivedAt), [data.items]);
  const lowStockItems = useMemo(() => activeItems.filter((item) => item.consumable && item.quantity <= item.minStock), [activeItems]);
  const unassignedItems = useMemo(() => activeItems.filter((item) => item.cabinetNumber == null), [activeItems]);
  const cabinetNumbers = useMemo(() => data.cabinets.map((cabinet) => cabinet.number), [data.cabinets]);
  const cabinetItems = useMemo(() => cabinetNumbers.map((number) => ({
    number,
    items: activeItems.filter((item) => item.cabinetNumber === number),
  })), [activeItems, cabinetNumbers]);
  const normalizedCabinetQuery = cabinetQuery.trim().toLocaleLowerCase("pt-BR");
  const visibleCabinetItems = useMemo(() => cabinetItems
    .map(({ number, items }) => ({
      number,
      items: items.filter((item) =>
        `${item.name} ${item.category}`.toLocaleLowerCase("pt-BR").includes(normalizedCabinetQuery)
      ),
    }))
    .filter(({ items }) => !normalizedCabinetQuery || items.length > 0),
  [cabinetItems, normalizedCabinetQuery]);
  const visibleUnassignedItems = useMemo(() => unassignedItems.filter((item) =>
    `${item.name} ${item.category}`.toLocaleLowerCase("pt-BR").includes(normalizedCabinetQuery)
  ), [unassignedItems, normalizedCabinetQuery]);
  const cabinetResultCount = visibleCabinetItems.reduce((total, cabinet) => total + cabinet.items.length, 0) + visibleUnassignedItems.length;
  const visitsByDate = useMemo(() => {
    const grouped = new Map<string, Visit[]>();
    for (const visit of data.visits) {
      const current = grouped.get(visit.visitDate);
      if (current) current.push(visit);
      else grouped.set(visit.visitDate, [visit]);
    }
    return grouped;
  }, [data.visits]);
  const today = dateKey(new Date());
  const todayVisits = (visitsByDate.get(today) ?? []).filter((visit) => visit.status !== "cancelada");
  const upcomingVisits = data.visits
    .filter((visit) => visit.visitDate >= today && visit.status === "agendada")
    .slice(0, 5);
  const monthKey = `${monthCursor.getFullYear()}-${String(monthCursor.getMonth() + 1).padStart(2, "0")}`;
  const monthVisitors = data.visits
    .filter((visit) => visit.visitDate.startsWith(monthKey) && visit.status !== "cancelada")
    .reduce((total, visit) => total + visit.visitors, 0);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.toLocaleLowerCase("pt-BR");
    return activeItems.filter((item) =>
      `${item.name} ${item.category}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery)
    );
  }, [activeItems, query]);

  const monthDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const previousLast = new Date(year, month, 0).getDate();
    const cells: { date: Date; current: boolean }[] = [];
    for (let i = firstDay - 1; i >= 0; i--) cells.push({ date: new Date(year, month - 1, previousLast - i), current: false });
    for (let day = 1; day <= lastDate; day++) cells.push({ date: new Date(year, month, day), current: true });
    while (cells.length < 42) cells.push({ date: new Date(year, month + 1, cells.length - firstDay - lastDate + 1), current: false });
    return cells;
  }, [monthCursor]);

  const selectedVisits = visitsByDate.get(selectedDate) ?? [];

  async function runAction(payload: Record<string, unknown>, close?: () => void) {
    try {
      setBusy(true);
      const result = await postAction(payload);
      toast.success(result.message || "Ação concluída.");
      close?.();
      await loadData();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir a ação.");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/");
  }

  function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void runAction(
      editingItem
        ? { action: "update_item", id: editingItem.id, name: form.get("name"), category: form.get("category"), cabinetNumber: form.get("cabinetNumber"), quantity: form.get("quantity"), unitType: form.get("unitType"), consumable: form.get("consumable"), minStock: form.get("minStock") }
        : { action: "create_item", name: form.get("name"), category: form.get("category"), cabinetNumber: form.get("cabinetNumber"), quantity: form.get("quantity"), unitType: form.get("unitType"), consumable: form.get("consumable"), minStock: form.get("minStock") },
      () => { setItemDialog(false); setEditingItem(null); }
    );
  }

  function submitCabinet(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void runAction({ action: "create_cabinet", cabinetNumber: form.get("cabinetNumber") }, () => setCabinetDialog(false));
  }

  function submitMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    void runAction({
      action: "movement",
      type: "saida",
      itemId: form.get("itemId"),
      quantity: form.get("quantity"),
      sector: form.get("sector"),
      recipient: form.get("recipient"),
      notes: form.get("notes"),
    }, () => formElement.reset());
  }

  function submitVisit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void runAction({
      action: editingVisit?.id ? "update_visit" : "create_visit",
      id: editingVisit?.id,
      visitDate: form.get("visitDate"),
      startTime: form.get("startTime"),
      endTime: form.get("endTime"),
      institution: form.get("institution"),
      responsible: form.get("responsible"),
      visitors: form.get("visitors"),
      status: visitStatus,
      notes: form.get("notes"),
    }, () => { setVisitDialog(false); setEditingVisit(null); setVisitStatus("agendada"); });
  }

  function openNewVisit(date = selectedDate) {
    setEditingVisit({
      id: 0,
      visitDate: date,
      startTime: "08:00",
      endTime: "09:30",
      institution: "",
      responsible: "",
      visitors: 1,
      status: "agendada",
      notes: "",
      createdAt: 0,
      updatedAt: 0,
    });
    setVisitStatus("agendada");
    setVisitDialog(true);
  }

  const headerTitle = navItems.find((item) => item.value === view)?.label ?? "CEICIM";

  return (
    <SidebarProvider>
      <Sidebar collapsible="offcanvas" className="ceicim-sidebar">
        <SidebarHeader className="brand-area">
          <div className="brand-mark" aria-hidden="true"><Sparkles /></div>
          <div><strong>CEICIM</strong><span>Gestão integrada</span></div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {navItems.map((item) => (
                  <SidebarMenuItem key={item.value}>
                    <SidebarMenuButton
                      isActive={view === item.value}
                      onClick={() => setView(item.value)}
                      tooltip={item.label}
                      className="nav-button"
                    >
                      <item.icon /><span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
                <SidebarMenuItem>
                  <SidebarMenuButton asChild tooltip="Forca Espacial" className="nav-button">
                    <a href="/jogos/forca"><Gamepad2 /><span>Forca Espacial</span></a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                {isAdmin && <SidebarMenuItem><SidebarMenuButton onClick={() => window.location.assign("/usuarios")} tooltip="Usuários" className="nav-button"><UserCog /><span>Usuários</span></SidebarMenuButton></SidebarMenuItem>}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="sidebar-footer">
          <div className="profile-dot">{initials}</div>
          <div><strong>{user.name}</strong><span>{isAdmin ? "Administrador" : "Operador"}</span></div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="app-shell">
        <header className="topbar">
          <div className="topbar-title">
            <SidebarTrigger className="menu-trigger"><Menu /></SidebarTrigger>
            <div><span>Centro Educacional Inovação de Ciências</span><h1>{headerTitle}</h1></div>
          </div>
          <div className="topbar-actions">
            <span className="today-chip"><ShieldCheck />Ambiente protegido</span>
            <span className="today-chip"><CalendarDays />{todayLabel()}</span>
            <Button variant="outline" onClick={() => window.location.assign("/api/inventory/pdf")}><FileDown /><span className="action-label">Baixar estoque PDF</span></Button>
            <Button variant="outline" size="icon" onClick={() => void loadData(true)} aria-label="Atualizar dados"><RefreshCw /></Button>
            <Button variant="ghost" size="icon" onClick={() => void logout()} aria-label="Sair"><LogOut /></Button>
          </div>
        </header>

        <main className="workspace">
          {loadError && (
            <div className="error-banner"><TriangleAlert /><div><strong>Dados indisponíveis</strong><span>{loadError}</span></div><Button variant="outline" size="sm" onClick={() => void loadData()}>Tentar novamente</Button></div>
          )}

          {view === "inicio" && (
            <section className="view-stack">
              <div className="welcome-row">
                <div><p className="eyebrow">Painel do dia</p><h2>Organização para receber, ensinar e inspirar.</h2><p>Acompanhe o estoque e as próximas visitas em um só lugar.</p></div>
                <Button onClick={() => openNewVisit(today)}><CalendarDays />Agendar visita</Button>
              </div>
              <div className="stats-grid">
                <StatCard icon={Boxes} label="Itens ativos" value={activeItems.length} detail="equipamentos e materiais" />
                <StatCard icon={TriangleAlert} label="Estoque baixo" value={lowStockItems.length} detail="itens pedem atenção" tone="red" />
                <StatCard icon={CalendarDays} label="Visitas hoje" value={todayVisits.length} detail="grupos previstos" tone="amber" />
                <StatCard icon={Users} label="Público no mês" value={monthVisitors} detail="visitantes programados" tone="violet" />
              </div>
              <div className="dashboard-grid">
                <article className="panel">
                  <div className="panel-heading"><div><p className="eyebrow">Agenda</p><h3>Próximas visitas</h3></div><Button variant="ghost" size="sm" onClick={() => setView("agenda")}>Ver agenda <ArrowRight /></Button></div>
                  {upcomingVisits.length ? (
                    <div className="visit-list">
                      {upcomingVisits.map((visit) => (
                        <button className="visit-row" key={visit.id} onClick={() => { setSelectedDate(visit.visitDate); setView("agenda"); }}>
                          <span className="date-block"><strong>{parseDate(visit.visitDate).getDate()}</strong><small>{monthNames[parseDate(visit.visitDate).getMonth()].slice(0, 3)}</small></span>
                          <span className="visit-main"><strong>{visit.institution}</strong><small><Clock3 /> {visit.startTime}–{visit.endTime} · <Users /> {visit.visitors} pessoas</small></span>
                          <ChevronRight />
                        </button>
                      ))}
                    </div>
                  ) : <EmptyState icon={CalendarDays} title="Nenhuma visita programada" text="Use “Agendar visita” para incluir o próximo grupo." />}
                </article>
                <article className="panel">
                  <div className="panel-heading"><div><p className="eyebrow">Atenção</p><h3>Estoque baixo</h3></div><Button variant="ghost" size="sm" onClick={() => setView("estoque")}>Ver estoque <ArrowRight /></Button></div>
                  {lowStockItems.length ? (
                    <div className="low-stock-list">
                      {lowStockItems.slice(0, 6).map((item) => (
                        <div className="stock-alert" key={item.id}><span><TriangleAlert /></span><div><strong>{item.name}</strong><small>{item.category}</small></div><b>{item.quantity}<small> / mín. {item.minStock}</small></b></div>
                      ))}
                    </div>
                  ) : <EmptyState icon={CheckCircle2} title="Estoque em dia" text="Nenhum item está abaixo do nível mínimo." />}
                </article>
              </div>
            </section>
          )}

          {view === "estoque" && (
            <section className="view-stack">
              <div className="section-actions">
                <div><p className="eyebrow">Controle de materiais</p><h2>Estoque ativo</h2><p>Itens com o mesmo nome, categoria e armário são somados automaticamente.</p></div>
                <Button onClick={() => { setEditingItem(null); setItemConsumable(true); setItemDialog(true); }}><PackagePlus />Cadastrar item</Button>
              </div>
              <article className="panel table-panel">
                <div className="table-tools"><label className="search-box"><Search /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nome ou categoria" /></label><Badge variant="secondary">{filteredItems.length} itens</Badge></div>
                {loading ? <div className="loading-line"><RefreshCw className="spin" />Carregando estoque...</div> : filteredItems.length ? (
                  <Table>
                    <TableHeader><TableRow><TableHead>Categoria</TableHead><TableHead>Item</TableHead><TableHead>Tipo</TableHead><TableHead className="text-center">Armário</TableHead><TableHead className="text-center">Saldo</TableHead><TableHead className="text-center">Mínimo</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {filteredItems.map((item) => {
                        const low = item.consumable && item.quantity <= item.minStock;
                        return <TableRow key={item.id}><TableCell><span className="category-pill">{item.category}</span></TableCell><TableCell className="font-semibold">{item.name}</TableCell><TableCell><Badge variant="secondary">{item.consumable ? "Consumível" : "Não consumível"}</Badge></TableCell><TableCell className="text-center"><span className="cabinet-pill">{item.cabinetNumber ? `Nº ${item.cabinetNumber}` : "Não definido"}</span></TableCell><TableCell className="text-center text-base font-bold">{quantityLabel(item.quantity, item.unitType)}</TableCell><TableCell className="text-center">{item.consumable ? item.minStock : "—"}</TableCell><TableCell><Badge className={low ? "badge-low" : "badge-ok"}>{item.consumable ? (low ? "Estoque baixo" : "Disponível") : "Não consumível"}</Badge></TableCell><TableCell><div className="row-actions">{isAdmin ? <><Button variant="ghost" size="icon-sm" aria-label={`Editar ${item.name}`} onClick={() => { setEditingItem(item); setItemConsumable(item.consumable); setItemDialog(true); }}><Pencil /></Button><Button variant="ghost" size="icon-sm" disabled={item.quantity !== 0} title={item.quantity === 0 ? "Arquivar item" : "Zere o saldo antes de arquivar"} aria-label={`Arquivar ${item.name}`} onClick={() => setArchiveTarget(item)}><Archive /></Button></> : <span className="operator-note">Somente consulta</span>}</div></TableCell></TableRow>;
                      })}
                    </TableBody>
                  </Table>
                ) : <EmptyState icon={Boxes} title={query ? "Nenhum item encontrado" : "Estoque ainda vazio"} text={query ? "Tente buscar por outro nome ou categoria." : "Cadastre o primeiro equipamento ou material do CEICIM."} />}
              </article>
            </section>
          )}

          {view === "armarios" && (
            <section className="view-stack">
              <div className="section-actions"><div><p className="eyebrow">Organização física</p><h2>Armários cadastrados</h2><p>Pesquise um equipamento para descobrir rapidamente onde ele está guardado.</p></div>{isAdmin && <Button onClick={() => setCabinetDialog(true)}><PackagePlus />Novo armário</Button>}</div>
              <article className="panel table-panel"><div className="table-tools"><label className="search-box"><Search /><Input value={cabinetQuery} onChange={(event) => setCabinetQuery(event.target.value)} placeholder="Pesquisar item ou categoria nos armários" /></label><Badge variant="secondary">{cabinetResultCount} {cabinetResultCount === 1 ? "item encontrado" : "itens encontrados"}</Badge></div></article>
              {visibleUnassignedItems.length > 0 && <div className="unassigned-banner"><PackageOpen /><div><strong>{visibleUnassignedItems.length} {visibleUnassignedItems.length === 1 ? "item sem armário" : "itens sem armário"}</strong><span>{visibleUnassignedItems.map((item) => item.name).join(", ")}.</span></div></div>}
              {normalizedCabinetQuery && cabinetResultCount === 0 ? <EmptyState icon={Search} title="Item não encontrado" text="Tente pesquisar por outro nome ou categoria." /> : <div className="cabinet-grid">
                {visibleCabinetItems.map(({ number, items }) => (
                  <article className="cabinet-card" key={number}>
                    <div className="cabinet-heading"><span><Warehouse /></span><div><small>ARMÁRIO</small><strong>{String(number).padStart(2, "0")}</strong></div><Badge variant="secondary">{items.length} {items.length === 1 ? "item" : "itens"}</Badge></div>
                    {items.length ? <div className="cabinet-list">{items.map((item) => <div key={item.id}><span><strong>{item.name}</strong><small>{item.category} · {item.consumable ? "Consumível" : "Não consumível"}</small></span><b>{quantityLabel(item.quantity, item.unitType)}</b></div>)}</div> : <p className="cabinet-empty">Nenhum item cadastrado neste armário.</p>}
                  </article>
                ))}
              </div>}
            </section>
          )}

          {view === "movimentar" && (
            <section className="view-stack narrow-view">
              <div className="section-actions"><div><p className="eyebrow">Movimentação</p><h2>Saída de materiais</h2><p>Todos os campos são obrigatórios para manter o controle e a segurança do estoque.</p></div></div>
              <MovementForm items={activeItems} busy={busy} onSubmit={submitMovement} />
            </section>
          )}

          {view === "agenda" && (
            <section className="view-stack">
              <div className="section-actions"><div><p className="eyebrow">Gerenciamento e controle de visitas</p><h2>Agenda de visitas do CEICIM</h2><p>Organize os grupos pelo calendário e anexe a ficha com a lista de visitantes em PDF.</p></div><Button onClick={() => openNewVisit(selectedDate)}><CalendarDays />Nova visita</Button></div>
              <div className="agenda-layout">
                <article className="panel calendar-panel">
                  <div className="calendar-header"><div><strong>{monthNames[monthCursor.getMonth()]}</strong><span>{monthCursor.getFullYear()}</span></div><div><Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() - 1, 1))}><ChevronLeft /></Button><Button variant="outline" size="sm" onClick={() => setMonthCursor(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Hoje</Button><Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => setMonthCursor(new Date(monthCursor.getFullYear(), monthCursor.getMonth() + 1, 1))}><ChevronRight /></Button></div></div>
                  <div className="calendar-grid week-header">{weekNames.map((day) => <span key={day}>{day}</span>)}</div>
                  <div className="calendar-grid days-grid">
                    {monthDays.map(({ date, current }) => {
                      const key = dateKey(date);
                      const visits = visitsByDate.get(key) ?? [];
                      const isToday = key === today;
                      return <button key={key} className={`calendar-day ${current ? "" : "outside"} ${selectedDate === key ? "selected" : ""}`} onClick={() => setSelectedDate(key)}><span className={isToday ? "today-number" : ""}>{date.getDate()}</span><div className="calendar-events">{visits.slice(0, 2).map((visit) => <small key={visit.id} className={`event-${visit.status}`}>{visit.startTime} {visit.institution}</small>)}{visits.length > 2 && <small className="more-events">+{visits.length - 2} visita(s)</small>}</div></button>;
                    })}
                  </div>
                </article>
                <aside className="panel day-panel">
                  <div className="day-heading"><div><p className="eyebrow">Dia selecionado</p><h3>{formatDate(selectedDate)}</h3></div><Button variant="ghost" size="icon" onClick={() => openNewVisit(selectedDate)} aria-label="Adicionar visita"><PackagePlus /></Button></div>
                  {selectedVisits.length ? <div className="day-visits">{selectedVisits.map((visit) => <button key={visit.id} className="day-visit-card" onClick={() => { setEditingVisit(visit); setVisitStatus(visit.status); setVisitDialog(true); }}><div><span>{visit.startTime}–{visit.endTime}</span><Badge className={`visit-${visit.status}`}>{statusLabel(visit.status)}</Badge></div><strong>{visit.institution}</strong><small><Users /> {visit.visitors} · Resp. {visit.responsible}</small><Pencil /></button>)}</div> : <EmptyState icon={CalendarDays} title="Dia livre" text="Não há visitas marcadas nesta data." />}
                </aside>
              </div>
            </section>
          )}

          {view === "documentos" && <DocumentsView />}

          {view === "arquivados" && (
            <section className="view-stack">
              <div className="section-actions"><div><p className="eyebrow">Administração</p><h2>Itens arquivados</h2><p>Somente administradores podem excluir. O item precisa ter saldo zerado e permanecer arquivado por 21 dias; o histórico é preservado.</p></div></div>
              <article className="panel table-panel">
                {archivedItems.length ? <Table><TableHeader><TableRow><TableHead>Item</TableHead><TableHead>Categoria</TableHead><TableHead className="text-center">Armário</TableHead><TableHead className="text-center">Saldo</TableHead><TableHead>Arquivado em</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader><TableBody>{archivedItems.map((item) => {
                  const canDelete = item.quantity === 0 && renderTime - (item.archivedAt ?? renderTime) >= 21 * 24 * 60 * 60 * 1000;
                  return <TableRow key={item.id}><TableCell className="font-semibold">{item.name}</TableCell><TableCell>{item.category}</TableCell><TableCell className="text-center">{item.cabinetNumber ? `Nº ${item.cabinetNumber}` : "—"}</TableCell><TableCell className="text-center">{quantityLabel(item.quantity, item.unitType)}</TableCell><TableCell>{item.archivedAt ? formatDateTime(item.archivedAt) : "—"}</TableCell><TableCell><div className="row-actions">{isAdmin ? <><Button variant="outline" size="sm" onClick={() => void runAction({ action: "unarchive_item", id: item.id })}><RotateCcw />Restaurar</Button><Button variant="ghost" size="icon-sm" disabled={!canDelete} title={item.quantity !== 0 ? "A exclusão exige saldo zerado" : canDelete ? "Excluir definitivamente" : "Disponível após 21 dias"} onClick={() => setDeleteTarget(item)}><Trash2 /></Button></> : <span className="operator-note">Somente consulta</span>}</div></TableCell></TableRow>;
                })}</TableBody></Table> : <EmptyState icon={Archive} title="Nenhum item arquivado" text="Os itens retirados do estoque ativo aparecerão aqui." />}
              </article>
            </section>
          )}

          {view === "sobre" && <AboutSystemView />}
        </main>

        <footer className="app-footer">Sistema de Gestão do CEICIM <span>•</span> Desenvolvido por <a href="https://www.linkedin.com/in/samuel-ladeia" target="_blank" rel="noopener noreferrer">Samuel Ladeia</a></footer>
      </SidebarInset>

      <Dialog open={itemDialog} onOpenChange={(open) => { setItemDialog(open); if (!open) setEditingItem(null); }}>
        <DialogContent className="form-dialog">
          <DialogHeader><DialogTitle>{editingItem ? "Editar item" : "Cadastrar novo item"}</DialogTitle><DialogDescription>{editingItem ? "Corrija os dados e a quantidade do item. O armário é opcional." : "O armário é opcional. Itens iguais, na mesma categoria e localização, terão a quantidade somada."}</DialogDescription></DialogHeader>
          <form key={editingItem?.id ?? "new"} onSubmit={submitItem} className="form-grid">
            <label className="field full"><span>Nome do item</span><Input name="name" defaultValue={editingItem?.name} placeholder="Ex.: Cabo HDMI" required autoFocus /></label>
            <label className="field full"><span>Categoria</span><Input name="category" defaultValue={editingItem?.category} placeholder="Ex.: Cabos e adaptadores" required /></label>
            <label className="field"><span>Armário (opcional)</span><select name="cabinetNumber" className="native-select" defaultValue={editingItem?.cabinetNumber == null ? "" : String(editingItem.cabinetNumber)}><option value="">Sem armário</option>{cabinetNumbers.map((number) => <option key={number} value={number}>Armário {number}</option>)}</select></label>
            <label className="field"><span>{editingItem ? "Quantidade atual" : "Quantidade inicial"}</span><Input name="quantity" type="number" min="0" step="1" defaultValue={editingItem?.quantity ?? 1} required />{editingItem && <small>Use este campo para corrigir uma quantidade cadastrada incorretamente.</small>}</label>
            <label className="field"><span>Unidade do saldo</span><select name="unitType" className="native-select" defaultValue={editingItem?.unitType ?? "unidade"} required><option value="unidade">Unidade</option><option value="caixa">Caixa</option><option value="pacote">Pacote</option></select><small>Define como o saldo será contado.</small></label>
            <label className="field"><span>Tipo do item</span><select name="consumable" className="native-select" value={String(itemConsumable)} onChange={(event) => setItemConsumable(event.target.value === "true")}><option value="true">Consumível</option><option value="false">Não consumível</option></select><small>Consumíveis usam alerta de estoque mínimo.</small></label>
            <label className="field"><span>Estoque mínimo {itemConsumable ? "" : "(não se aplica)"}</span><Input name="minStock" type="number" min="1" step="1" defaultValue={editingItem?.consumable === false ? 4 : editingItem?.minStock ?? 4} disabled={!itemConsumable} required={itemConsumable} /></label>
            <DialogFooter className="full"><Button type="button" variant="outline" onClick={() => setItemDialog(false)}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? "Salvando..." : editingItem ? "Salvar alterações" : "Cadastrar item"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={cabinetDialog} onOpenChange={setCabinetDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Adicionar novo armário</DialogTitle><DialogDescription>Informe o número que identifica o armário. Não é permitido repetir um número já cadastrado.</DialogDescription></DialogHeader>
          <form onSubmit={submitCabinet} className="form-grid">
            <label className="field full"><span>Número do armário</span><Input name="cabinetNumber" type="number" min="1" max="999" placeholder="Ex.: 19" required autoFocus /></label>
            <DialogFooter className="full"><Button type="button" variant="outline" onClick={() => setCabinetDialog(false)}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? "Salvando..." : "Adicionar armário"}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={visitDialog} onOpenChange={(open) => { setVisitDialog(open); if (!open) setEditingVisit(null); }}>
        <DialogContent className="form-dialog visit-dialog">
          <DialogHeader><DialogTitle>{editingVisit?.id ? "Editar visita" : "Agendar nova visita"}</DialogTitle><DialogDescription>Registre o grupo e o período reservado para a visita.</DialogDescription></DialogHeader>
          <form key={editingVisit?.id ?? `new-${editingVisit?.visitDate}`} onSubmit={submitVisit} className="form-grid">
            <label className="field"><span>Data</span><Input name="visitDate" type="date" defaultValue={editingVisit?.visitDate ?? selectedDate} required /></label>
            <label className="field"><span>Situação</span><Select value={visitStatus} onValueChange={(value) => setVisitStatus(value as Visit["status"])}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="agendada">Agendada</SelectItem><SelectItem value="realizada">Realizada</SelectItem><SelectItem value="cancelada">Cancelada</SelectItem></SelectContent></Select></label>
            <label className="field"><span>Horário inicial</span><Input name="startTime" type="time" defaultValue={editingVisit?.startTime ?? "08:00"} required /></label>
            <label className="field"><span>Horário final</span><Input name="endTime" type="time" defaultValue={editingVisit?.endTime ?? "09:30"} required /></label>
            <label className="field full"><span>Escola ou instituição</span><Input name="institution" defaultValue={editingVisit?.institution} placeholder="Nome da escola ou grupo" required /></label>
            <label className="field"><span>Responsável pelo grupo</span><Input name="responsible" defaultValue={editingVisit?.responsible} placeholder="Nome do responsável" required /></label>
            <label className="field"><span>Número de visitantes</span><Input name="visitors" type="number" min="1" defaultValue={editingVisit?.visitors ?? 1} required /></label>
            <label className="field full"><span>Observações</span><Textarea name="notes" defaultValue={editingVisit?.notes ?? ""} placeholder="Informações importantes para a equipe" /></label>
            <DialogFooter className="full"><Button type="button" variant="outline" onClick={() => setVisitDialog(false)}>Cancelar</Button><Button type="submit" disabled={busy}>{busy ? "Salvando..." : editingVisit?.id ? "Salvar alterações" : "Agendar visita"}</Button></DialogFooter>
          </form>
          {editingVisit?.id ? <VisitDocuments visit={editingVisit} /> : <div className="visit-document-hint"><FileText /><div><strong>Ficha com a lista de visitantes</strong><span>Primeiro salve o agendamento. Depois, abra novamente a visita para enviar o PDF correspondente a esse dia.</span></div></div>}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!archiveTarget} onOpenChange={(open) => !open && setArchiveTarget(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Arquivar {archiveTarget?.name}?</AlertDialogTitle><AlertDialogDescription>Somente administradores podem arquivar e o saldo deve estar zerado. O item sairá do estoque ativo, mas poderá ser restaurado.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => archiveTarget && void runAction({ action: "archive_item", id: archiveTarget.id }, () => setArchiveTarget(null))}>Arquivar item</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir definitivamente?</AlertDialogTitle><AlertDialogDescription>Esta ação é exclusiva de administrador e só é liberada após 21 dias com saldo zerado. O cadastro de {deleteTarget?.name} será removido, mas o histórico de auditoria será preservado.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => deleteTarget && void runAction({ action: "delete_archived_item", id: deleteTarget.id }, () => setDeleteTarget(null))}>Excluir item</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
      </AlertDialog>

      <Toaster richColors position="top-right" />
    </SidebarProvider>
  );
}

type StoredDocument = { pathname: string; name: string; size: number; uploadedAt: string };

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function DocumentsView() {
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [uploading, setUploading] = useState(false);

  const loadDocuments = useCallback(async () => {
    setLoadingDocuments(true);
    try {
      const response = await fetch("/api/documents", { cache: "no-store" });
      const result = await response.json() as { documents?: StoredDocument[]; error?: string };
      if (response.status === 401) { window.location.assign("/"); return; }
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar os documentos.");
      setDocuments(result.documents ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar os documentos.");
    } finally {
      setLoadingDocuments(false);
    }
  }, []);

  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  async function uploadDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setUploading(true);
    try {
      const response = await fetch("/api/documents", { method: "POST", body: data });
      const result = await response.json() as { error?: string };
      if (response.status === 401) { window.location.assign("/"); return; }
      if (!response.ok) throw new Error(result.error || "Não foi possível enviar o documento.");
      form.reset();
      toast.success("Documento enviado com sucesso.");
      await loadDocuments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar o documento.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <section className="view-stack">
      <div className="section-actions">
        <div><p className="eyebrow">Apoio aos estagiários</p><h2>Documentos de Estagiário</h2><p>Guarde modelos, justificativas e comprovantes úteis para o estágio.</p></div>
      </div>
      <article className="panel">
        <div className="panel-heading"><div><p className="eyebrow">Novo arquivo</p><h3>Enviar documento de estagiário</h3></div></div>
        <form onSubmit={uploadDocument} className="form-grid">
          <label className="field full"><span>Selecione o arquivo</span><Input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" required /><small>Formatos aceitos: PDF, JPG, PNG, DOC e DOCX. Máximo de 10 MB.</small></label>
          <div className="full form-submit"><Button type="submit" disabled={uploading}>{uploading ? <><RefreshCw className="spin" />Enviando...</> : <><Upload />Enviar documento</>}</Button></div>
        </form>
      </article>
      <article className="panel table-panel">
        <div className="panel-heading"><div><p className="eyebrow">Arquivos disponíveis</p><h3>Documentos de estagiário salvos</h3></div><Button variant="outline" size="sm" onClick={() => void loadDocuments()} disabled={loadingDocuments}><RefreshCw className={loadingDocuments ? "spin" : ""} />Atualizar</Button></div>
        {loadingDocuments ? <div className="loading-line"><RefreshCw className="spin" />Carregando documentos...</div> : documents.length ? (
          <Table>
            <TableHeader><TableRow><TableHead>Documento</TableHead><TableHead>Tamanho</TableHead><TableHead>Enviado em</TableHead><TableHead className="text-right">Baixar</TableHead></TableRow></TableHeader>
            <TableBody>{documents.map((document) => <TableRow key={document.pathname}><TableCell className="font-semibold"><span className="category-pill"><FileText /> {document.name}</span></TableCell><TableCell>{formatFileSize(document.size)}</TableCell><TableCell>{new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(document.uploadedAt))}</TableCell><TableCell className="text-right"><Button variant="outline" size="sm" onClick={() => window.location.assign(`/api/documents/download?pathname=${encodeURIComponent(document.pathname)}`)}><Download />Baixar</Button></TableCell></TableRow>)}</TableBody>
          </Table>
        ) : <EmptyState icon={FileText} title="Nenhum documento enviado" text="Envie o primeiro arquivo para deixá-lo disponível aos próximos estagiários." />}
      </article>
    </section>
  );
}

function AboutSystemView() {
  const features = [
    { icon: Boxes, title: "Controle de estoque", text: "Cadastra materiais e equipamentos, controla quantidades, unidades, categorias e estoque mínimo." },
    { icon: Warehouse, title: "Organização por armários", text: "Mostra onde cada item está guardado e também permite cadastrar materiais que não ficam em armários." },
    { icon: ArrowUpFromLine, title: "Saída de materiais", text: "Registra quantidade retirada, setor de destino, responsável e observação, preservando a rastreabilidade." },
    { icon: CalendarDays, title: "Controle de visitas", text: "Organiza escolas e grupos pelo calendário e permite anexar a ficha de visitantes em PDF a cada agendamento." },
    { icon: FileText, title: "Documentos de estagiário", text: "Armazena modelos, justificativas e comprovantes para facilitar o trabalho dos atuais e futuros estagiários." },
    { icon: Gamepad2, title: "Forca Espacial", text: "Oferece uma atividade educativa com perguntas administráveis, cronômetro, astronauta e ranking com pódio." },
  ];
  return (
    <section className="view-stack about-system">
      <div className="about-hero">
        <div><p className="eyebrow">CEICIM · Gestão integrada</p><h2>Sobre o Sistema</h2><p>Uma plataforma criada para organizar o estoque, as visitas, os documentos e as atividades educativas do laboratório em um único ambiente seguro.</p></div>
        <span><ShieldCheck /></span>
      </div>
      <div className="about-feature-grid">{features.map(({ icon: Icon, title, text }) => <article className="about-feature" key={title}><span><Icon /></span><div><h3>{title}</h3><p>{text}</p></div></article>)}</div>
      <div className="about-columns">
        <article className="panel about-panel"><div className="panel-heading"><div><p className="eyebrow">Como funciona</p><h3>Fluxo simples e seguro</h3></div></div><ol><li><strong>Entre com seu usuário e senha.</strong><span>Cada pessoa utiliza uma conta individual.</span></li><li><strong>Escolha a função no menu.</strong><span>Estoque, armários, saídas, visitas, documentos ou jogo.</span></li><li><strong>Registre as informações.</strong><span>Os dados ficam salvos para consulta nos aparelhos autorizados.</span></li><li><strong>Acompanhe e atualize.</strong><span>O sistema mostra saldos, alertas, agenda e arquivos de forma organizada.</span></li></ol></article>
        <article className="panel about-panel"><div className="panel-heading"><div><p className="eyebrow">Perfis de acesso</p><h3>Administrador e operador</h3></div></div><div className="about-roles"><div><Badge>Administrador</Badge><p>Gerencia usuários, edita itens, administra perguntas do jogo e executa funções exclusivas de segurança.</p></div><div><Badge variant="secondary">Operador</Badge><p>Consulta o estoque, registra saídas, organiza visitas, anexa fichas e utiliza as funções operacionais permitidas.</p></div></div></article>
      </div>
      <article className="about-security"><ShieldCheck /><div><strong>Proteção das informações</strong><p>O sistema utiliza autenticação, permissões por perfil, conexão segura e banco de dados protegido. As ações administrativas ficam restritas ao administrador.</p></div></article>
      <p className="about-credit">Sistema desenvolvido por <strong>Samuel Ladeia</strong> para o Centro Educacional Inovação de Ciências — CEICIM.</p>
    </section>
  );
}

function VisitDocuments({ visit }: { visit: Visit }) {
  const [documents, setDocuments] = useState<StoredDocument[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);

  const loadVisitDocuments = useCallback(async () => {
    setLoadingFiles(true);
    try {
      const response = await fetch(`/api/visit-documents?visitId=${visit.id}`, { cache: "no-store" });
      const result = await response.json() as { documents?: StoredDocument[]; error?: string };
      if (response.status === 401) { window.location.assign("/"); return; }
      if (!response.ok) throw new Error(result.error || "Não foi possível carregar as fichas da visita.");
      setDocuments(result.documents ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível carregar as fichas da visita.");
    } finally {
      setLoadingFiles(false);
    }
  }, [visit.id]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadVisitDocuments(), 0);
    return () => window.clearTimeout(timer);
  }, [loadVisitDocuments]);

  async function uploadVisitDocument(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    formData.set("visitId", String(visit.id));
    setUploadingFile(true);
    try {
      const response = await fetch("/api/visit-documents", { method: "POST", body: formData });
      const result = await response.json() as { error?: string };
      if (response.status === 401) { window.location.assign("/"); return; }
      if (!response.ok) throw new Error(result.error || "Não foi possível enviar a ficha da visita.");
      form.reset();
      toast.success("Ficha de visitantes enviada com sucesso.");
      await loadVisitDocuments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a ficha da visita.");
    } finally {
      setUploadingFile(false);
    }
  }

  return (
    <section className="visit-documents">
      <div className="visit-documents-heading"><div><p className="eyebrow">Controle da visita</p><h3>Ficha de visitantes — {formatDate(visit.visitDate)}</h3><span>{visit.institution}</span></div>{!loadingFiles && <Badge variant="secondary">{documents.length} {documents.length === 1 ? "ficha" : "fichas"}</Badge>}</div>
      <form onSubmit={uploadVisitDocument} className="visit-document-upload">
        <label className="field"><span>Lista de nomes em PDF</span><Input name="file" type="file" accept="application/pdf,.pdf" required /><small>Somente PDF, com no máximo 10 MB.</small></label>
        <Button type="submit" disabled={uploadingFile}>{uploadingFile ? <><RefreshCw className="spin" />Enviando...</> : <><Upload />Adicionar ficha</>}</Button>
      </form>
      {loadingFiles ? <div className="visit-documents-loading"><RefreshCw className="spin" />Carregando fichas...</div> : documents.length ? <div className="visit-document-list">{documents.map((document) => <div key={document.pathname}><FileText /><span><strong>{document.name}</strong><small>{formatFileSize(document.size)} · {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(document.uploadedAt))}</small></span><Button type="button" variant="outline" size="sm" onClick={() => window.location.assign(`/api/visit-documents/download?pathname=${encodeURIComponent(document.pathname)}`)}><Download />Baixar</Button></div>)}</div> : <p className="visit-documents-empty">Nenhuma ficha anexada a esta visita.</p>}
    </section>
  );
}

function MovementForm({ items, busy, onSubmit }: {
  items: Item[];
  busy: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const [selectedItemId, setSelectedItemId] = useState("");
  const selectedItem = items.find((item) => String(item.id) === selectedItemId);
  return (
    <article className="panel movement-card">
      <div className="movement-heading saida"><span><ArrowUpFromLine /></span><div><h3>Registrar saída</h3><p>Informe o destino, quem recebeu e o motivo da retirada.</p></div></div>
      <form onSubmit={onSubmit} onReset={() => setSelectedItemId("")} className="form-grid">
        <label className="field full"><span>Item do estoque</span><select name="itemId" className="native-select" required value={selectedItemId} onChange={(event) => setSelectedItemId(event.target.value)}><option value="" disabled>Selecione um item</option>{items.map((item) => <option key={item.id} value={item.id}>{item.name} — saldo {quantityLabel(item.quantity, item.unitType)}</option>)}</select></label>
        <label className="field"><span>Local de retirada</span><Input value={selectedItem ? (selectedItem.cabinetNumber == null ? "Sem armário" : `Armário ${selectedItem.cabinetNumber}`) : "Selecione um item"} readOnly /></label>
        <label className="field"><span>Quantidade {selectedItem ? `em ${selectedItem.unitType === "caixa" ? "caixas" : selectedItem.unitType === "pacote" ? "pacotes" : "unidades"}` : ""}</span><Input name="quantity" type="number" min="1" defaultValue="1" required /></label>
        <label className="field"><span>Setor de destino</span><Input name="sector" placeholder="Ex.: Astronomia" required /></label><label className="field full"><span>Entregue para</span><Input name="recipient" placeholder="Nome de quem recebeu" required /></label>
        <label className="field full"><span>Observação / motivo</span><Textarea name="notes" placeholder="Informe o motivo da retirada" required /></label>
        <div className="full form-submit"><Button type="submit" disabled={busy || items.length === 0}>{busy ? "Registrando..." : "Confirmar saída"}</Button>{items.length === 0 && <small>Cadastre um item antes de registrar uma saída.</small>}</div>
      </form>
    </article>
  );
}
