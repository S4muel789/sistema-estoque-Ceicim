"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowLeft, KeyRound, LoaderCircle, Mail, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ceicim/password-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Toaster } from "@/components/ui/sonner";

type ManagedUser = { id: number; name: string; username: string; email: string | null; role: string; active: boolean; createdAt: number };

export default function UsersManager({ currentUserId }: { currentUserId: number }) {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<ManagedUser | null>(null);
  const [emailTarget, setEmailTarget] = useState<ManagedUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [role, setRole] = useState("operador");

  const load = useCallback(async () => {
    const response = await fetch("/api/users", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível carregar os usuários.");
    setUsers(result.users);
    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load().catch((error) => { toast.error(error.message); setLoading(false); }), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function action(payload: Record<string, unknown>) {
    setBusy(true);
    try {
      const response = await fetch("/api/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível concluir a ação.");
      toast.success(result.message);
      await load();
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Falha na operação.");
      return false;
    } finally { setBusy(false); }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const created = await action({ action: "create", name: form.get("name"), username: form.get("username"), email: form.get("email"), password: form.get("password"), role });
    if (created) { setCreateOpen(false); setRole("operador"); }
  }

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    const changed = await action({ action: "reset_password", id: resetTarget?.id, password });
    if (changed) setResetTarget(null);
  }

  async function updateEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    const changed = await action({ action: "update_email", id: emailTarget?.id, email });
    if (changed) setEmailTarget(null);
  }

  async function removeUser() {
    const removed = await action({ action: "delete", id: deleteTarget?.id });
    if (removed) setDeleteTarget(null);
  }

  return (
    <main className="users-page">
      <header className="users-header"><div><Button variant="ghost" onClick={() => window.location.assign("/dashboard")}><ArrowLeft />Voltar ao painel</Button><p className="eyebrow">Administração</p><h1>Usuários e permissões</h1><p>Crie acessos individuais e escolha entre administrador e operador.</p></div><Button onClick={() => setCreateOpen(true)}><Plus />Novo usuário</Button></header>
      <section className="panel table-panel">
        {loading ? <div className="loading-line"><LoaderCircle className="spin" />Carregando usuários...</div> : (
          <Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Usuário</TableHead><TableHead>E-mail</TableHead><TableHead>Perfil</TableHead><TableHead>Situação</TableHead><TableHead className="text-right">Ações</TableHead></TableRow></TableHeader><TableBody>
            {users.map((user) => <TableRow key={user.id}><TableCell className="font-semibold">{user.name}{user.id === currentUserId && <small className="block text-muted-foreground">Sua conta</small>}</TableCell><TableCell>@{user.username}</TableCell><TableCell>{user.email || <span className="text-muted-foreground">Não cadastrado</span>}</TableCell><TableCell><Select value={user.role} disabled={busy || user.id === currentUserId} onValueChange={(value) => void action({ action: "update", id: user.id, role: value, active: user.active })}><SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="administrador">Administrador</SelectItem><SelectItem value="operador">Operador</SelectItem></SelectContent></Select></TableCell><TableCell><div className="status-switch"><Switch checked={user.active} disabled={busy || user.id === currentUserId} onCheckedChange={(active) => void action({ action: "update", id: user.id, role: user.role, active })}/><Badge className={user.active ? "badge-ok" : "action-arquivamento"}>{user.active ? "Ativo" : "Inativo"}</Badge></div></TableCell><TableCell className="text-right"><div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => setEmailTarget(user)}><Mail />E-mail</Button><Button variant="outline" size="sm" onClick={() => setResetTarget(user)}><KeyRound />Redefinir senha</Button><Button variant="destructive" size="sm" disabled={busy || user.id === currentUserId} onClick={() => setDeleteTarget(user)}><Trash2 />Excluir</Button></div></TableCell></TableRow>)}
          </TableBody></Table>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent><DialogHeader><DialogTitle>Criar novo usuário</DialogTitle><DialogDescription>A pessoa entrará com o usuário e a senha definidos aqui. O e-mail será utilizado somente para recuperar o acesso.</DialogDescription></DialogHeader><form className="form-grid" onSubmit={create}><label className="field full"><span>Nome completo</span><Input name="name" required /></label><label className="field full"><span>E-mail</span><Input name="email" type="email" autoComplete="email" required /></label><label className="field full"><span>Usuário</span><Input name="username" placeholder="Ex.: Maria Silva ou maria.silva" autoComplete="off" minLength={3} maxLength={40} required /><small>Espaços e acentos serão ajustados automaticamente.</small></label><label className="field"><span>Senha inicial</span><PasswordInput name="password" minLength={10} maxLength={128} autoComplete="new-password" required /></label><label className="field"><span>Perfil</span><Select value={role} onValueChange={setRole}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="operador">Operador</SelectItem><SelectItem value="administrador">Administrador</SelectItem></SelectContent></Select></label><DialogFooter className="full"><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button><Button disabled={busy}>{busy ? "Criando..." : "Criar usuário"}</Button></DialogFooter></form></DialogContent></Dialog>
      <Dialog open={!!emailTarget} onOpenChange={(open) => !open && setEmailTarget(null)}><DialogContent><DialogHeader><DialogTitle>E-mail de recuperação</DialogTitle><DialogDescription>Cadastre o e-mail de {emailTarget?.name}. Os links para trocar a senha serão enviados para este endereço.</DialogDescription></DialogHeader><form className="form-grid" onSubmit={updateEmail}><label className="field full"><span>E-mail</span><Input name="email" type="email" autoComplete="email" defaultValue={emailTarget?.email ?? ""} required autoFocus /></label><DialogFooter className="full"><Button type="button" variant="outline" onClick={() => setEmailTarget(null)}>Cancelar</Button><Button disabled={busy}><Mail />Salvar e-mail</Button></DialogFooter></form></DialogContent></Dialog>
      <Dialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}><DialogContent><DialogHeader><DialogTitle>Redefinir senha</DialogTitle><DialogDescription>Defina uma senha com pelo menos 10 caracteres para {resetTarget?.name}. As sessões atuais serão encerradas.</DialogDescription></DialogHeader><form className="form-grid" onSubmit={reset}><label className="field full"><span>Nova senha</span><PasswordInput name="password" minLength={10} maxLength={128} autoComplete="new-password" required autoFocus /></label><DialogFooter className="full"><Button type="button" variant="outline" onClick={() => setResetTarget(null)}>Cancelar</Button><Button disabled={busy}><ShieldCheck />Salvar nova senha</Button></DialogFooter></form></DialogContent></Dialog>
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}><DialogContent><DialogHeader><DialogTitle>Excluir usuário?</DialogTitle><DialogDescription>Esta ação excluirá permanentemente o acesso de {deleteTarget?.name}. Usuário: {deleteTarget?.username}. Todas as sessões dessa conta serão encerradas. O histórico já registrado será preservado.</DialogDescription></DialogHeader><DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button type="button" variant="destructive" disabled={busy} onClick={() => void removeUser()}><Trash2 />{busy ? "Excluindo..." : "Excluir usuário"}</Button></DialogFooter></DialogContent></Dialog>
      <Toaster richColors position="top-right" />
    </main>
  );
}
