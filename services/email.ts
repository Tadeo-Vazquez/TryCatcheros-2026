const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

type EmailTemplateParams = {
  to_email: string;
  email: string;
  to_name: string;
  from_email: string;
  subject: string;
  estado: string;
  mensaje: string;
};

const emailJsConfig = {
  serviceId: process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID ?? '',
  pendingTemplateId: process.env.EXPO_PUBLIC_EMAILJS_PENDING_TEMPLATE_ID ?? '',
  approvedTemplateId: process.env.EXPO_PUBLIC_EMAILJS_APPROVED_TEMPLATE_ID ?? '',
  publicKey: process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY ?? '',
  fromEmail: process.env.EXPO_PUBLIC_EMAILJS_FROM_EMAIL ?? '',
};

async function enviarEmail(templateId: string, params: EmailTemplateParams) {
  if (!emailJsConfig.serviceId || !templateId || !emailJsConfig.publicKey || !emailJsConfig.fromEmail) {
    throw new Error('Falta configurar EmailJS en el archivo .env.');
  }
  if (!params.to_email.trim()) {
    throw new Error('El correo del destinatario está vacío.');
  }

  const response = await fetch(EMAILJS_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: emailJsConfig.serviceId,
      template_id: templateId,
      user_id: emailJsConfig.publicKey,
      template_params: params,
    }),
  });

  if (!response.ok) {
    throw new Error(`EmailJS devolvió ${response.status}: ${await response.text()}`);
  }
}

export function enviarMailRegistroPendiente(email: string, nombre: string) {
  return enviarEmail(emailJsConfig.pendingTemplateId, {
    to_email: email,
    email,
    to_name: nombre,
    from_email: emailJsConfig.fromEmail,
    subject: 'Tu registro está pendiente',
    estado: 'pendiente',
    mensaje: 'Bienvenido. Tu registro se encuentra pendiente, en breve te vamos a aceptar.',
  });
}

export function enviarMailRegistroAprobado(email: string, nombre: string) {
  return enviarEmail(emailJsConfig.approvedTemplateId, {
    to_email: email,
    email,
    to_name: nombre,
    from_email: emailJsConfig.fromEmail,
    subject: 'Tu registro fue aprobado',
    estado: 'aprobado',
    mensaje: '¡Felicidades! Ya fuiste aprobado, podés ingresar a nuestra app.',
  });
}