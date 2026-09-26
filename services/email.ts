const EMAILJS_ENDPOINT = 'https://api.emailjs.com/api/v1.0/email/send';

type EmailTemplateParams = {
  to_email: string;
  email: string;
  to_name: string;
  from_email: string;
  subject: string;
  estado: string;
  estado_color: string;
  estado_fondo: string;
  estado_borde: string;
  titulo_estado: string;
  mensaje: string;
  mensaje_final: string;
  texto_acceso: string;
};

const emailJsConfig = {
  serviceId: process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID ?? '',
  pendingTemplateId: process.env.EXPO_PUBLIC_EMAILJS_PENDING_TEMPLATE_ID ?? '',
  approvedTemplateId: process.env.EXPO_PUBLIC_EMAILJS_APPROVED_TEMPLATE_ID ?? '',
  publicKey: process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY ?? '',
  fromEmail: process.env.EXPO_PUBLIC_EMAILJS_FROM_EMAIL ?? '',
};

async function enviarEmail(templateId: string, params: EmailTemplateParams) {
  console.log('[Email] Iniciando envío:', {
    templateId,
    destinatario: params.to_email,
    estado: params.estado,
  });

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

  const responseText = await response.text();
  console.log('[Email] Respuesta EmailJS:', {
    status: response.status,
    ok: response.ok,
    body: responseText,
  });

  if (!response.ok) {
    throw new Error(`EmailJS devolvió ${response.status}: ${responseText}`);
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
    estado_color: '#9a6700',
    estado_fondo: '#fff4d6',
    estado_borde: '#e0a100',
    titulo_estado: 'Tu registro está pendiente',
    mensaje: 'Bienvenido. Tu registro se encuentra pendiente, en breve te vamos a aceptar.',
    mensaje_final: 'Te avisaremos por este medio cuando el estado de tu registro cambie.',
    texto_acceso: 'Todavía no podés ingresar a la aplicación hasta que tu registro sea aprobado.',
  });
}

export function enviarMailRegistroFinalizado(
  email: string,
  nombre: string,
  estado: 'aprobado' | 'rechazado',
) {
  const aprobado = estado === 'aprobado';

  return enviarEmail(emailJsConfig.approvedTemplateId, {
    to_email: email,
    email,
    to_name: nombre,
    from_email: emailJsConfig.fromEmail,
    subject: aprobado ? 'Tu registro fue aprobado' : 'Tu registro fue rechazado',
    estado,
    estado_color: aprobado ? '#237a3b' : '#b42318',
    estado_fondo: aprobado ? '#e8f7e9' : '#fde8e8',
    estado_borde: aprobado ? '#4caf50' : '#d64545',
    titulo_estado: aprobado ? '¡Felicitaciones!' : 'Información sobre tu registro',
    mensaje: aprobado
      ? 'Tu registro fue aprobado correctamente. Ya podés ingresar a nuestra app utilizando el correo y la contraseña que elegiste al registrarte.'
      : 'Tu registro no fue aprobado en esta oportunidad. Si considerás que se trata de un error, comunicate con el restaurante para obtener más información.',
    mensaje_final: aprobado
      ? '¡Te damos la bienvenida a La estancia Argentina!'
      : 'Lamentamos no poder habilitar tu cuenta en esta oportunidad.',
    texto_acceso: aprobado
      ? 'Ya podés ingresar a la aplicación con tus credenciales registradas.'
      : 'Por el momento no podés ingresar a la aplicación con este registro.',
  });
}

export function enviarMailRegistroAprobado(email: string, nombre: string) {
  return enviarMailRegistroFinalizado(email, nombre, 'aprobado');
}