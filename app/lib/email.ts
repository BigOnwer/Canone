import { Resend } from "resend";

/**
 * Envio de emails via Resend (resend.com).
 *
 * Configuração no .env:
 *   RESEND_API_KEY=re_SuaApiKey          ← obrigatório
 *   EMAIL_FROM="Canonê <onboarding@resend.dev>"
 *
 * Em desenvolvimento sem domínio verificado, use o endereço de sandbox
 * do Resend: onboarding@resend.dev — só consegue entregar para o email
 * cadastrado na conta do Resend (perfeito para testes).
 *
 * Em produção: verifique seu domínio em resend.com/domains e troque
 * EMAIL_FROM para "Canonê <noreply@seudominio.com.br>".
 */
function getClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(
      "[email] RESEND_API_KEY não configurada. " +
      "Adicione ao .env: RESEND_API_KEY=re_... — emails não serão enviados."
    );
    return null;
  }
  return new Resend(key);
}

const FROM =
  process.env.EMAIL_FROM ?? "Canonê <onboarding@resend.dev>";

export interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  text?: string;
  idempotencyKey?: string;
}

export async function sendEmail(payload: EmailPayload): Promise<boolean> {
  const resend = getClient();

  if (!resend) {
    // Sem chave configurada — loga para facilitar depuração local
    console.log(
      `[email:mock] Para: ${payload.to}\nAssunto: ${payload.subject}\n` +
      `(configure RESEND_API_KEY no .env para enviar de verdade)`
    );
    return true;
  }

  const { error } = await resend.emails.send(
    {
      from: FROM,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      ...(payload.text ? { text: payload.text } : {}),
    },
    payload.idempotencyKey ? { idempotencyKey: payload.idempotencyKey } : undefined,
  );

  if (error) {
    console.error("[email] Resend error:", error);
    return false;
  }

  return true;
}

// ── Templates ─────────────────────────────────────────────────────────────────

function baseLayout(content: string, studioName: string, context = "Gestão de projetos"): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Canonê</title>
  <style>
    body { margin:0; padding:0; background:#F5F3EF; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .wrapper { max-width:600px; margin:0 auto; }
    .header { background:#0F0F0F; border-bottom:4px solid #FF4D00; padding:32px 40px; text-align:center; }
    .header h1 { color:#fff; margin:0; font-size:22px; font-weight:800; letter-spacing:-0.5px; }
    .header p { color:#F5F3EF; margin:4px 0 0; font-size:14px; opacity:.72; }
    .body { background:#fff; padding:36px 40px; }
    .body h2 { color:#0F0F0F; font-size:20px; margin:0 0 8px; font-weight:700; }
    .body p { color:#4B5563; font-size:15px; line-height:1.7; margin:0 0 16px; }
    .table { width:100%; border-collapse:collapse; margin:20px 0; }
    .table th { background:#FFF8F4; color:#D93F00; font-size:12px; text-transform:uppercase; letter-spacing:0.5px; padding:10px 12px; text-align:left; border-bottom:2px solid #FFD7C5; }
    .table td { padding:10px 12px; font-size:14px; color:#374151; border-bottom:1px solid #F3F4F6; }
    .table tr:last-child td { border-bottom:none; }
    .btn { display:inline-block; background:#FF4D00; color:#fff !important; text-decoration:none; padding:14px 32px; border-radius:12px; font-weight:700; font-size:15px; margin:8px 0 24px; }
    .info-box { background:#FFF8F4; border-left:4px solid #FF4D00; padding:14px 18px; border-radius:0 8px 8px 0; margin:16px 0; }
    .info-box p { margin:0; font-size:14px; color:#0F0F0F; }
    .footer { background:#F5F3EF; padding:24px 40px; text-align:center; border-top:1px solid #E1DED7; }
    .footer p { color:#9CA3AF; font-size:12px; margin:0; }
    .deadline { background:#FEF3C7; border:1px solid #FCD34D; border-radius:8px; padding:10px 14px; display:inline-block; font-size:13px; color:#92400E; font-weight:600; margin:8px 0 20px; }
  </style>
</head>
<body>
<div class="wrapper">
  <div class="header">
    <h1>Canonê</h1>
    <p>${context} · ${studioName}</p>
  </div>
  <div class="body">${content}</div>
  <div class="footer">
    <p>Este email foi enviado pelo Canonê em nome de <strong>${studioName}</strong>.<br/>
    Se você não esperava receber isto, pode ignorar este email.</p>
  </div>
</div>
</body>
</html>`;
}

export interface QuoteEmailData {
  supplierName: string;
  studioName: string;
  projectName: string;
  requestTitle: string;
  deadline?: string | null;
  items: { name: string; qty: number; unit: string }[];
  portalUrl: string; // URL completa da página do fornecedor
}

export interface QuoteResponseEmailData {
  recipientName?: string | null;
  supplierName: string;
  studioName: string;
  projectName: string;
  requestTitle: string;
  totalCents: number;
}

export interface StageDecisionEmailData {
  recipientName?: string | null;
  clientName: string;
  studioName: string;
  projectName: string;
  stageName: string;
  approved: boolean;
  feedback?: string;
}

export interface InvoiceReminderEmailData {
  clientName: string;
  clientEmail: string;
  studioName: string;
  projectName: string;
  description: string;
  amountCents: number;
  dueDate: Date;
  type: "DUE_SOON" | "DUE_TODAY" | "OVERDUE_3" | "OVERDUE_10";
  paymentInstructions?: string | null;
}

const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character] ?? character);

export function buildStudioInvitationEmail(data: { studioName: string; inviterName: string; role: string; dashboardUrl: string; expiresAt: Date }): { html: string; text: string; subject: string } {
  const studioName = escapeHtml(data.studioName);
  const inviterName = escapeHtml(data.inviterName);
  const role = escapeHtml(data.role);
  const expiration = data.expiresAt.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const subject = `${data.inviterName} convidou você para o ${data.studioName}`;
  const text = `${data.inviterName} convidou você para participar do estúdio ${data.studioName} como ${data.role}. Entre no Canonê e aceite o convite até ${expiration}: ${data.dashboardUrl}`;
  const html = baseLayout(`
    <h2>Você recebeu um convite</h2>
    <p><strong>${inviterName}</strong> convidou você para colaborar no estúdio <strong>${studioName}</strong>.</p>
    <div class="info-box"><p><strong>Função:</strong> ${role}<br/><strong>Válido até:</strong> ${expiration}</p></div>
    <p>Entre na sua conta — ou crie uma usando este mesmo e-mail — para revisar e aceitar o convite.</p>
    <a class="btn" href="${escapeHtml(data.dashboardUrl)}">Ver convite no Canonê</a>
  `, data.studioName, "Convite para o estúdio");
  return { html, text, subject };
}

export function buildInvoiceReminderEmail(data: InvoiceReminderEmailData): { html: string; text: string; subject: string } {
  const labels = {
    DUE_SOON: "Lembrete de vencimento",
    DUE_TODAY: "Cobrança com vencimento hoje",
    OVERDUE_3: "Cobrança em atraso",
    OVERDUE_10: "Cobrança pendente",
  } as const;
  const messages = {
    DUE_SOON: "Esta cobrança vence em breve. Por favor, programe o pagamento até a data informada.",
    DUE_TODAY: "Esta cobrança vence hoje. Caso já tenha realizado o pagamento, desconsidere este aviso.",
    OVERDUE_3: "Identificamos que esta cobrança continua pendente. Pedimos a gentileza de regularizar o pagamento.",
    OVERDUE_10: "Esta cobrança permanece pendente há alguns dias. Entre em contato com o escritório caso precise de apoio.",
  } as const;
  const amount = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(data.amountCents / 100);
  const dueDate = data.dueDate.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  const title = labels[data.type];
  const clientName = escapeHtml(data.clientName);
  const projectName = escapeHtml(data.projectName);
  const description = escapeHtml(data.description);
  const instructions = data.paymentInstructions?.trim() ? `<div class="info-box"><p><strong>Informações para pagamento:</strong><br/>${escapeHtml(data.paymentInstructions).replace(/\n/g, "<br/>")}</p></div>` : "";
  const html = baseLayout(`
    <h2>Olá, ${clientName}!</h2>
    <p>${messages[data.type]}</p>
    <table class="table"><tbody>
      <tr><td><strong>Projeto</strong></td><td>${projectName}</td></tr>
      <tr><td><strong>Cobrança</strong></td><td>${description}</td></tr>
      <tr><td><strong>Valor</strong></td><td>${amount}</td></tr>
      <tr><td><strong>Vencimento</strong></td><td>${dueDate}</td></tr>
    </tbody></table>
    ${instructions}
    <p>Em caso de dúvidas, responda a este e-mail ou entre em contato com o escritório.</p>
  `, data.studioName, "Contas a receber");
  return {
    subject: `[${data.studioName}] ${title} — ${data.projectName}`,
    html,
    text: `Olá, ${data.clientName}!\n\n${messages[data.type]}\n\nProjeto: ${data.projectName}\nCobrança: ${data.description}\nValor: ${amount}\nVencimento: ${dueDate}${data.paymentInstructions?.trim() ? `\n\nInformações para pagamento:\n${data.paymentInstructions.trim()}` : ""}`,
  };
}

export function buildStageDecisionEmail(data: StageDecisionEmailData): { html: string; text: string; subject: string } {
  const decision = data.approved ? "aprovou" : "solicitou alterações em";
  const title = data.approved ? "Etapa aprovada pelo cliente" : "Alterações solicitadas pelo cliente";
  const greeting = data.recipientName ? `Olá, ${data.recipientName}!` : title;
  const feedback = data.feedback ? `<p><strong>Comentário do cliente:</strong> ${data.feedback}</p>` : "";
  const html = baseLayout(`
    <h2>${greeting}</h2>
    <p><strong>${data.clientName}</strong> ${decision} a etapa <strong>${data.stageName}</strong> do projeto <strong>${data.projectName}</strong>.</p>
    <div class="info-box"><p><strong>Decisão:</strong> ${title}</p></div>
    ${feedback}
    <p>Acesse o Canonê para registrar os próximos passos e manter o cronograma atualizado.</p>
  `, data.studioName);
  return {
    subject: `[Cliente] ${title} — ${data.projectName}`,
    html,
    text: `${greeting}\n\n${data.clientName} ${decision} a etapa ${data.stageName} do projeto ${data.projectName}.${data.feedback ? `\n\nComentário: ${data.feedback}` : ""}`,
  };
}

/** Notifica o escritÃ³rio quando um fornecedor conclui a proposta pÃºblica. */
export function buildQuoteResponseEmail(data: QuoteResponseEmailData): { html: string; text: string; subject: string } {
  const total = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(data.totalCents / 100);
  const greeting = data.recipientName ? `OlÃ¡, ${data.recipientName}!` : "Nova proposta recebida";

  const html = baseLayout(`
    <h2>${greeting}</h2>
    <p><strong>${data.supplierName}</strong> enviou uma proposta para a solicitaÃ§Ã£o <strong>${data.requestTitle}</strong>.</p>
    <div class="info-box">
      <p><strong>Projeto:</strong> ${data.projectName}<br/>
      <strong>Valor total:</strong> ${total}</p>
    </div>
    <p>A proposta jÃ¡ estÃ¡ disponÃ­vel para comparaÃ§Ã£o e decisÃ£o no Canonê.</p>
  `, data.studioName);

  return {
    subject: `[CotaÃ§Ã£o recebida] ${data.requestTitle} â€” ${data.supplierName}`,
    html,
    text: `${greeting}\n\n${data.supplierName} enviou uma proposta para ${data.requestTitle}.\nProjeto: ${data.projectName}\nValor total: ${total}\n\nA proposta estÃ¡ disponÃ­vel no Canonê.`,
  };
}

export function buildSupplierQuoteEmail(data: QuoteEmailData): { html: string; text: string; subject: string } {
  const deadlineStr = data.deadline
    ? new Date(data.deadline).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })
    : null;

  const itemsRows = data.items
    .map(i => `<tr><td>${i.name}</td><td style="text-align:center">${i.qty} ${i.unit}</td></tr>`)
    .join("");

  const html = baseLayout(`
    <h2>Olá, ${data.supplierName}!</h2>
    <p>
      O escritório <strong>${data.studioName}</strong> está solicitando uma cotação para
      o projeto <strong>${data.projectName}</strong>.
    </p>

    <div class="info-box">
      <p><strong>Solicitação:</strong> ${data.requestTitle}</p>
    </div>

    ${deadlineStr ? `<div class="deadline">⏰ Prazo para resposta: ${deadlineStr}</div>` : ""}

    <p><strong>Itens para cotar:</strong></p>
    <table class="table">
      <thead>
        <tr><th>Item</th><th style="text-align:center">Quantidade</th></tr>
      </thead>
      <tbody>${itemsRows}</tbody>
    </table>

    <p>
      Clique no botão abaixo para acessar o formulário de resposta. Não é necessário criar conta —
      o link já está vinculado à sua cotação.
    </p>

    <a href="${data.portalUrl}" class="btn">📋 Responder cotação</a>

    <p style="font-size:13px;color:#9CA3AF;">
      Ou copie e cole este endereço no seu navegador:<br/>
      <span style="color:#D93F00">${data.portalUrl}</span>
    </p>
  `, data.studioName);

  const text = `
Olá, ${data.supplierName}!

O escritório ${data.studioName} está solicitando uma cotação para o projeto "${data.projectName}".

Solicitação: ${data.requestTitle}
${deadlineStr ? `Prazo: ${deadlineStr}` : ""}

Itens:
${data.items.map(i => `- ${i.name}: ${i.qty} ${i.unit}`).join("\n")}

Para responder, acesse:
${data.portalUrl}

Canonê
`.trim();

  return {
    subject: `[Cotação] ${data.requestTitle} — ${data.studioName}`,
    html,
    text,
  };
}

export function buildEmailChangeVerificationEmail(data: {
  name?: string | null;
  newEmail: string;
  verificationUrl: string;
  expiresAt: Date;
}): { html: string; text: string; subject: string } {
  const name = escapeHtml(data.name?.trim() || "usuário");
  const newEmail = escapeHtml(data.newEmail);
  const verificationUrl = escapeHtml(data.verificationUrl);
  const expiration = data.expiresAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return {
    subject: "Confirme seu novo email no Canonê",
    text: `Olá, ${data.name?.trim() || "usuário"}! Confirme a alteração do seu email para ${data.newEmail}: ${data.verificationUrl}. O link expira às ${expiration}.`,
    html: baseLayout(`
      <h2>Confirme seu novo email</h2>
      <p>Olá, <strong>${name}</strong>! Recebemos uma solicitação para alterar o email de acesso da sua conta para <strong>${newEmail}</strong>.</p>
      <a class="btn" href="${verificationUrl}">Confirmar novo email</a>
      <div class="info-box"><p>Este link é de uso único e expira às <strong>${expiration}</strong>.</p></div>
      <p>Se você não solicitou esta alteração, não clique no botão e mantenha seu email atual.</p>
    `, "Sua conta", "Segurança da conta"),
  };
}

export function buildEmailChangedNotice(data: {
  name?: string | null;
  oldEmail: string;
  newEmail: string;
}): { html: string; text: string; subject: string } {
  const name = escapeHtml(data.name?.trim() || "usuário");
  const newEmail = escapeHtml(data.newEmail);
  return {
    subject: "O email da sua conta Canonê foi alterado",
    text: `Olá, ${data.name?.trim() || "usuário"}. O email da sua conta Canonê foi alterado de ${data.oldEmail} para ${data.newEmail}. Se não foi você, altere sua senha e entre em contato com o suporte.`,
    html: baseLayout(`
      <h2>Email de acesso alterado</h2>
      <p>Olá, <strong>${name}</strong>. O email da sua conta foi alterado com sucesso para <strong>${newEmail}</strong>.</p>
      <div class="info-box"><p>Se você não reconhece esta alteração, redefina sua senha imediatamente e entre em contato com o suporte.</p></div>
    `, "Sua conta", "Alerta de segurança"),
  };
}

export function buildPasswordResetEmail(data: {
  name?: string | null;
  resetUrl: string;
  expiresAt: Date;
}): { html: string; text: string; subject: string } {
  const name = escapeHtml(data.name?.trim() || "usuário");
  const resetUrl = escapeHtml(data.resetUrl);
  const expiration = data.expiresAt.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return {
    subject: "Redefina sua senha do Canonê",
    text: `Olá, ${data.name?.trim() || "usuário"}! Redefina sua senha pelo link: ${data.resetUrl}. O link expira às ${expiration}. Se você não solicitou, ignore este email.`,
    html: baseLayout(`
      <h2>Redefinição de senha</h2>
      <p>Olá, <strong>${name}</strong>! Use o botão abaixo para criar uma nova senha para sua conta.</p>
      <a class="btn" href="${resetUrl}">Criar nova senha</a>
      <div class="info-box"><p>O link é de uso único e expira às <strong>${expiration}</strong>.</p></div>
      <p>Se você não solicitou uma nova senha, ignore este email. Sua senha atual continuará funcionando.</p>
    `, "Sua conta", "Recuperação de acesso"),
  };
}

export function buildPasswordChangedNotice(data: {
  name?: string | null;
}): { html: string; text: string; subject: string } {
  const rawName = data.name?.trim() || "usuário";
  const name = escapeHtml(rawName);
  return {
    subject: "A senha da sua conta Canonê foi alterada",
    text: `Olá, ${rawName}. A senha da sua conta Canonê foi alterada. Se não foi você, solicite uma nova redefinição de senha e entre em contato com o suporte.`,
    html: baseLayout(`
      <h2>Senha alterada com sucesso</h2>
      <p>Olá, <strong>${name}</strong>. A senha da sua conta foi redefinida.</p>
      <div class="info-box"><p>Se você não reconhece esta alteração, solicite imediatamente uma nova redefinição de senha e entre em contato com o suporte.</p></div>
    `, "Sua conta", "Alerta de segurança"),
  };
}
