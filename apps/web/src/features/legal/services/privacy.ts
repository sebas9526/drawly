import type { LegalDocument } from '../types/legal-document';

export const PRIVACY_POLICY: LegalDocument = {
  title: 'Política de privacidad',
  summary:
    'Usamos tus datos solo para que las rifas funcionen: tu cuenta si organizas, y tu nombre y teléfono si reservas una boleta, para que el organizador gestione tu reserva. No vendemos datos personales. Esta política sigue la Ley 1581 de 2012 y el Decreto 1074 de 2015.',
  sections: [
    {
      id: 'responsables',
      title: 'Quién trata tus datos',
      paragraphs: [
        'Drawly es responsable del tratamiento de los datos de las cuentas de organizador.',
        'Los datos de participantes y vendedores de una rifa pertenecen a su organizador, que es el responsable de su tratamiento. Drawly los almacena y procesa por cuenta del organizador, como encargado del tratamiento, y solo para prestar el servicio.',
      ],
    },
    {
      id: 'datos',
      title: 'Qué datos recolectamos',
      paragraphs: [],
      items: [
        'Organizadores: nombre, correo y contraseña (guardada cifrada por nuestro proveedor de autenticación), y la información de sus rifas, incluidas las fotos del premio.',
        'Participantes: nombre, teléfono y, si se entregan, correo y documento de identidad; además, las boletas reservadas o pagadas y el vendedor que las gestionó.',
        'Vendedores: nombre y, si el organizador los registra, teléfono, correo y notas.',
        'Datos técnicos: la dirección IP de quien reserva desde una página pública, que se usa solo para limitar abusos, y los datos de sesión necesarios para mantener la cuenta abierta.',
      ],
    },
    {
      id: 'finalidades',
      title: 'Para qué los usamos',
      paragraphs: [],
      items: [
        'Crear y proteger tu cuenta y permitir el inicio de sesión y la recuperación de contraseña.',
        'Registrar reservas, pagos y ganadores, y permitir que el organizador contacte a los participantes sobre su boleta.',
        'Mostrar las páginas públicas de las rifas y los reportes del organizador.',
        'Prevenir fraudes, abusos y accesos no autorizados.',
        'Cumplir obligaciones legales y atender requerimientos de autoridades competentes.',
      ],
    },
    {
      id: 'datos-publicos',
      title: 'Qué se muestra en la página pública de una rifa',
      paragraphs: [
        'La página pública muestra la información de la rifa, el estado de cada número (disponible, reservado o pagado) y los nombres de los vendedores. Nunca muestra teléfonos, correos ni documentos.',
        'Cuando la rifa se cierra, se publican el número ganador y el nombre del ganador, para dar transparencia al sorteo.',
      ],
    },
    {
      id: 'autorizacion',
      title: 'Autorización',
      paragraphs: [
        'Al crear una cuenta o reservar una boleta autorizas el tratamiento de tus datos para las finalidades descritas. Los organizadores que registren datos de terceros declaran contar con su autorización.',
      ],
    },
    {
      id: 'terceros',
      title: 'Con quién compartimos los datos',
      paragraphs: ['No vendemos ni alquilamos datos personales. Los compartimos solo con:'],
      items: [
        'El organizador de la rifa en la que participas.',
        'Proveedores que nos prestan infraestructura: Supabase (base de datos, autenticación y almacenamiento de archivos) y Vercel (alojamiento del sitio). Sus servidores pueden estar fuera de Colombia, incluido Estados Unidos, por lo que tus datos se transmiten internacionalmente bajo sus compromisos de seguridad y confidencialidad.',
        'Autoridades, cuando una norma o una orden lo exija.',
      ],
    },
    {
      id: 'whatsapp',
      title: 'WhatsApp',
      paragraphs: [
        'Los botones de WhatsApp solo abren la aplicación con un mensaje sugerido; Drawly no envía mensajes por su cuenta. Lo que se envíe por WhatsApp queda sujeto a las políticas de ese servicio.',
      ],
    },
    {
      id: 'conservacion',
      title: 'Cuánto tiempo los conservamos',
      paragraphs: [
        'Conservamos los datos mientras la cuenta o la rifa estén activas y el tiempo adicional que exijan las obligaciones legales o la atención de reclamos. Las reservas que no se pagan se liberan en la fecha del sorteo.',
      ],
    },
    {
      id: 'derechos',
      title: 'Tus derechos',
      paragraphs: ['Como titular de los datos puedes, de forma gratuita:'],
      items: [
        'Conocer, actualizar y rectificar tus datos.',
        'Pedir prueba de la autorización que otorgaste.',
        'Ser informado sobre el uso que se ha dado a tus datos.',
        'Revocar la autorización o pedir la supresión de tus datos, cuando no exista un deber legal de conservarlos.',
        'Presentar quejas ante la Superintendencia de Industria y Comercio, después de haber agotado el trámite con nosotros o con el organizador.',
      ],
    },
    {
      id: 'procedimiento',
      title: 'Cómo ejercer tus derechos',
      paragraphs: [
        'Si participaste en una rifa, puedes dirigirte primero a su organizador. También puedes escribirnos al canal de contacto indicado al final de esta política, con tu nombre, el dato de contacto con el que te registraste y tu solicitud.',
        'Respondemos las consultas en máximo 10 días hábiles y los reclamos en máximo 15 días hábiles, prorrogables en los términos de la Ley 1581 de 2012.',
      ],
    },
    {
      id: 'seguridad',
      title: 'Seguridad',
      paragraphs: [
        'Aplicamos medidas técnicas y administrativas razonables: conexiones cifradas, contraseñas cifradas y reglas de acceso que impiden que un organizador vea los datos de otro. Ningún sistema es infalible; si detectamos un incidente que afecte tus datos, lo informaremos según la ley.',
      ],
    },
    {
      id: 'menores',
      title: 'Menores de edad',
      paragraphs: [
        'Drawly no está dirigido a menores de 18 años, que no deben crear cuentas ni reservar boletas.',
      ],
    },
    {
      id: 'almacenamiento-local',
      title: 'Cookies y almacenamiento local',
      paragraphs: [
        'Usamos solo el almacenamiento necesario para mantener tu sesión y recordar si prefieres el modo claro u oscuro. No usamos cookies de publicidad.',
      ],
    },
    {
      id: 'cambios',
      title: 'Cambios a esta política',
      paragraphs: [
        'Publicaremos cualquier cambio en esta página con su fecha. Si el cambio afecta las finalidades del tratamiento, lo avisaremos antes de aplicarlo.',
      ],
    },
  ],
};
