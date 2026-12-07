"use client";

import { FormEvent, useEffect, useState } from "react";
import { Boxes, KeyRound, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ceicim/password-input";

export default function LoginForm() {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetch("/api/auth/setup-status", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Não foi possível verificar o acesso.");
        setNeedsSetup(Boolean(result.needsSetup));
      })
      .catch((value) => setError(value instanceof Error ? value.message : "Falha ao verificar o acesso."))
      .finally(() => setChecking(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSuccess("");
    const payload = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      const endpoint = needsSetup ? "/api/auth/setup" : recovering ? "/api/auth/recover" : "/api/auth/login";
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Não foi possível entrar.");
      if (recovering) { setSuccess(result.message); return; }
      window.location.assign("/dashboard");
    } catch (value) {
      setError(value instanceof Error ? value.message : "Não foi possível entrar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-brand"><span><Sparkles /></span><div><strong>CEICIM</strong><small>Gestão integrada</small></div></div>
        <div className="login-copy"><p className="eyebrow">Acesso interno</p><h1>Estoque e visitas, organizados em um só lugar.</h1><p>Entre com suas credenciais individuais para acessar o sistema.</p></div>
        <div className="login-features"><span><Boxes /> Controle de materiais</span><span><ShieldCheck /> Perfis protegidos</span></div>
      </section>
      <section className="login-panel">
        <div className="login-card">
          <span className="login-icon"><KeyRound /></span>
          <p className="eyebrow">{needsSetup ? "Configuração inicial" : recovering ? "Recuperação segura" : "Bem-vindo"}</p>
          <h2>{needsSetup ? "Criar administrador" : recovering ? "Recuperar acesso" : "Entrar no sistema"}</h2>
          <p>{needsSetup ? "Crie a primeira conta administrativa usando o código de ativação." : recovering ? "Informe o e-mail cadastrado. Você receberá um link temporário para criar uma nova senha." : "Use seu usuário e sua senha próprios."}</p>
          {checking ? <div className="login-loading"><LoaderCircle className="spin" /> Verificando sistema...</div> : (
            <form onSubmit={submit} className="login-form">
              {needsSetup && <><label className="field"><span>Nome completo</span><Input name="name" autoComplete="name" required /></label><label className="field"><span>E-mail</span><Input name="email" type="email" autoComplete="email" required /></label><label className="field"><span>Código de ativação</span><PasswordInput name="setupKey" autoComplete="one-time-code" required /></label></>}
              {recovering ? <label className="field"><span>E-mail cadastrado</span><Input name="email" type="email" autoComplete="email" required autoFocus /></label> : <><label className="field"><span>Usuário</span><Input name="username" autoComplete="username" placeholder="ex.: samuel" required autoFocus={!needsSetup} /></label><label className="field"><span>Senha</span><PasswordInput name="password" minLength={needsSetup ? 10 : undefined} maxLength={128} autoComplete={needsSetup ? "new-password" : "current-password"} required /></label></>}
              {error && <div className="login-error">{error}</div>}
              {success && <div className="login-success">{success}</div>}
              {!success && <Button type="submit" size="lg" disabled={busy}>{busy ? <><LoaderCircle className="spin" /> Aguarde...</> : needsSetup ? "Criar conta e entrar" : recovering ? "Enviar link de recuperação" : "Entrar"}</Button>}
              {!needsSetup && <button type="button" className="login-recovery-link" onClick={() => { setRecovering((value) => !value); setError(""); setSuccess(""); }}>{recovering ? "Voltar ao login" : "Esqueci minha senha"}</button>}
            </form>
          )}
        </div>
        <footer>Sistema de Gestão do CEICIM <span>•</span> Desenvolvido por <a href="https://www.linkedin.com/in/samuel-ladeia" target="_blank" rel="noopener noreferrer">Samuel Ladeia</a></footer>
      </section>
    </main>
  );
}
