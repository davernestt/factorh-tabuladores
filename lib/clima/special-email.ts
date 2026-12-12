export const SPECIAL_CLIMATE_SUBJECT = "Arrendamás | Invitación a la Encuesta de Clima Laboral 2026";
export const SPECIAL_CLIMATE_FROM = '"David Carrillo | FactorRH" <David@factorh.com.mx>';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[character] || character));

export function specialClimateEmail(name: string, link: string) {
  const safeName = escapeHtml(name.trim().split(/\s+/)[0] || "colaborador");
  const safeLink = escapeHtml(link);
  const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><title>${SPECIAL_CLIMATE_SUBJECT}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;color:#222;">
<div style="display:none;font-size:1px;color:#f3f4f6;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">Tu opinión ayudará a Arrendamás a identificar oportunidades para fortalecer el ambiente de trabajo.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f3f4f6;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
<tr><td style="background:#262626;padding:22px 28px;border-bottom:4px solid #f47b20;"><div style="font-size:23px;font-weight:800;letter-spacing:-.5px;color:#ffffff;">Factor<span style="color:#f47b20;">RH</span></div><div style="margin-top:5px;color:#d1d5db;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;">Consultoría en Recursos Humanos</div></td></tr>
<tr><td style="padding:30px 28px 12px;"><p style="margin:0 0 18px;font-size:16px;line-height:1.6;">Hola ${safeName},</p><h1 style="margin:0 0 16px;color:#262626;font-size:23px;line-height:1.3;">Tu opinión puede mejorar el ambiente de trabajo</h1><p style="margin:0 0 14px;color:#4b5563;font-size:15px;line-height:1.7;">Te invitamos a participar en la <strong>Encuesta de Clima Laboral 2026 de Arrendamás</strong>. El objetivo es conocer cómo vivimos el trabajo diario e identificar oportunidades de mejora para el equipo.</p><p style="margin:0 0 22px;color:#4b5563;font-size:15px;line-height:1.7;">Tus respuestas son confidenciales y se presentarán de forma agregada. El control de participación se utiliza únicamente para dar seguimiento a las invitaciones; no se comparten respuestas individuales con la empresa.</p>
<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin:24px auto 20px;"><tr><td align="center" bgcolor="#f47b20" style="border-radius:7px;"><a href="${safeLink}" target="_blank" style="display:inline-block;padding:15px 24px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;border-radius:7px;">Responder mi encuesta de clima laboral</a></td></tr></table>
<p style="margin:0 0 20px;text-align:center;color:#6b7280;font-size:12px;line-height:1.6;">Si el botón no abre la encuesta, responde a este correo y con gusto te apoyamos.</p>
<div style="margin:22px 0;padding:14px 16px;border-left:3px solid #f47b20;background:#f9fafb;color:#4b5563;font-size:13px;line-height:1.6;"><strong style="color:#262626;">Invitación personal</strong><br>Esta liga es individual y no debe compartirse. Puedes responder desde tu computadora o celular.</div>
<p style="margin:0 0 10px;color:#4b5563;font-size:14px;line-height:1.7;">Gracias por dedicar unos minutos a compartir tu experiencia.</p><p style="margin:0 0 4px;color:#262626;font-size:14px;font-weight:700;">David Carrillo</p><p style="margin:0;color:#6b7280;font-size:13px;">FactorRH · Recursos Humanos</p></td></tr>
<tr><td style="padding:18px 28px 24px;border-top:1px solid #e5e7eb;color:#6b7280;font-size:12px;line-height:1.7;">¿Necesitas ayuda? <a href="mailto:David@factorh.com.mx" style="color:#c75b0a;text-decoration:underline;">David@factorh.com.mx</a> · <a href="tel:+523323720905" style="color:#c75b0a;text-decoration:underline;">33 2372 0905</a><br>Este mensaje fue enviado por FactorRH para la Encuesta de Clima Laboral de Arrendamás.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `Hola ${name.trim().split(/\s+/)[0] || "colaborador"},\n\nTe invitamos a participar en la Encuesta de Clima Laboral 2026 de Arrendamás. El objetivo es conocer cómo vivimos el trabajo diario e identificar oportunidades de mejora para el equipo.\n\nTus respuestas son confidenciales y se presentarán de forma agregada. El control de participación se utiliza únicamente para dar seguimiento a las invitaciones; no se comparten respuestas individuales con la empresa.\n\nResponder mi encuesta de clima laboral: ${link}\n\nEsta liga es individual y no debe compartirse. Puedes responder desde tu computadora o celular.\n\nGracias por dedicar unos minutos a compartir tu experiencia.\n\nDavid Carrillo\nFactorRH · Recursos Humanos\nSoporte: David@factorh.com.mx · 33 2372 0905`;
  return { subject: SPECIAL_CLIMATE_SUBJECT, html, text };
}
