"use client";

import { FormEvent, useState } from "react";
import { KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ceicim/password-input";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("newPassword") ?? "");
    const confirmation = String(form.get("confirmation") ?? "");
    if (newPassword !== confirmation) { setError("As senhas digitadas não são iguais."); return; }
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, newPassword }) });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "Não foi possível alterar a senha.");
      setSuccess(result.message || "Senha alterada com sucesso.");
    } catch (value) { setError(value instanceof Error ? value.message : "Não foi possível alterar a senha."); }
    finally { setBusy(false); }
  }

  return <main className="login-page"><section className="login-visual"><div className="login-brand"><span><ShieldCheck /></span><div><strong>CEICIM</strong><small>Gestão integrada</small></div></div><div className="login-copy"><p className="eyebrow">Recuperação segura</p><h1>Crie uma nova senha.</h1><p>O link recebido por e-mail é temporário e só pode ser usado uma vez.</p></div></section><section className="login-panel"><div className="login-card"><span className="login-icon"><KeyRound /></span><p className="eyebrow">Nova senha</p><h2>Redefinir acesso</h2>{!token ? <div className="login-error">Este link de recuperação está incompleto.</div> : success ? <><div className="login-success">{success}</div><Button className="w-full" size="lg" onClick={() => window.location.assign("/")}>Ir para o login</Button></> : <form onSubmit={submit} className="login-form"><label className="field"><span>Nova senha</span><PasswordInput name="newPassword" minLength={10} maxLength={128} autoComplete="new-password" required autoFocus /></label><label className="field"><span>Confirmar nova senha</span><PasswordInput name="confirmation" minLength={10} maxLength={128} autoComplete="new-password" required /></label>{error && <div className="login-error">{error}</div>}<Button type="submit" size="lg" disabled={busy}>{busy ? <><LoaderCircle className="spin" />Aguarde...</> : "Salvar nova senha"}</Button></form>}</div><footer>Sistema de Gestão do CEICIM <span>•</span> Desenvolvido por <a href="https://www.linkedin.com/in/samuel-ladeia" target="_blank" rel="noopener noreferrer">Samuel Ladeia</a></footer></section></main>;
}
