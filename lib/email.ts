type PasswordResetEmail = { to: string; name: string; resetUrl: string };

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);
}

export async function sendPasswordResetEmail({ to, name, resetUrl }: PasswordResetEmail) {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("Serviço de e-mail não configurado.");
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "Content-Type": "application/json", "api-key": apiKey },
    body: JSON.stringify({
      sender: { name: "Sistema CEICIM", email: from },
      to: [{ email: to, name }],
      subject: "Redefinição de senha — Sistema CEICIM",
      htmlContent: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#10243d"><h2>Redefinição de senha</h2><p>Olá, ${escapeHtml(name)}.</p><p>Recebemos uma solicitação para trocar sua senha no Sistema de Gestão do CEICIM.</p><p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#0b6170;color:#fff;text-decoration:none;font-weight:bold">Criar nova senha</a></p><p>Este link expira em 30 minutos e só pode ser usado uma vez.</p><p style="color:#65758a;font-size:13px">Se você não solicitou essa alteração, ignore esta mensagem. Sua senha atual continuará válida.</p></div>`,
    }),
  });
  if (!response.ok) throw new Error(`Falha ao enviar e-mail (${response.status}).`);
}
