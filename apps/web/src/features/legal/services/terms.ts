import type { LegalDocument } from '../types/legal-document';

export const TERMS_OF_SERVICE: LegalDocument = {
  title: 'Términos y condiciones',
  summary:
    'Drawly es una herramienta para que los organizadores administren sus rifas. Cada rifa pertenece a su organizador, que responde por sus permisos, el cobro, el sorteo y la entrega del premio. Drawly no organiza rifas, no vende boletas y hoy no recibe ni guarda dinero.',
  sections: [
    {
      id: 'que-es-drawly',
      title: 'Qué es Drawly',
      paragraphs: [
        'Drawly es una plataforma de software que permite a una persona u organización (el "organizador") crear rifas, generar boletas numeradas, compartir un enlace público, registrar reservas y pagos, y registrar el número ganador.',
        'Drawly no es operador de juegos de suerte y azar, no organiza ni promociona rifas por cuenta propia, no vende boletas y no es parte del acuerdo entre el organizador y quienes compran boletas (los "participantes").',
      ],
    },
    {
      id: 'aceptacion',
      title: 'Aceptación de estos términos',
      paragraphs: [
        'Al crear una cuenta, reservar una boleta o usar Drawly de cualquier otra forma aceptas estos términos y la Política de privacidad. Si no estás de acuerdo, no uses la plataforma.',
        'Para crear una cuenta de organizador o reservar una boleta debes ser mayor de 18 años y tener capacidad legal para obligarte.',
      ],
    },
    {
      id: 'cuentas',
      title: 'Cuentas de organizador',
      paragraphs: [
        'La información de tu cuenta debe ser verdadera y estar actualizada. Eres responsable de mantener tu contraseña en reserva y de toda la actividad que ocurra con tu cuenta, incluida la de los vendedores a quienes compartas enlaces.',
      ],
    },
    {
      id: 'responsabilidades-del-organizador',
      title: 'Responsabilidades del organizador',
      paragraphs: [
        'Cada organizador es el único responsable de sus rifas. En particular, se compromete a:',
      ],
      items: [
        'Obtener, antes de vender boletas, las autorizaciones exigidas por la ley colombiana para rifas (Ley 643 de 2001 y sus normas reglamentarias), ante Coljuegos o la autoridad territorial que corresponda, y pagar los derechos de explotación que apliquen.',
        'Tener el premio ofrecido, describirlo de forma veraz y entregarlo al ganador en las condiciones anunciadas.',
        'Realizar el sorteo en la fecha publicada y con el mecanismo anunciado.',
        'Recibir los pagos de las boletas, emitir los soportes que correspondan y atender devoluciones y reclamos de los participantes.',
        'Publicar información cierta sobre el precio, la cantidad de boletas, la fecha y el mecanismo del sorteo.',
        'Tratar los datos personales de los participantes y vendedores conforme a la ley y a la Política de privacidad, como responsable de esos datos.',
      ],
    },
    {
      id: 'participantes',
      title: 'Participantes',
      paragraphs: [
        'Quien reserva una boleta contrata con el organizador de la rifa, no con Drawly. Antes de pagar, verifica la identidad del organizador y que la rifa cuente con las autorizaciones necesarias.',
        'Una reserva aparta un número, pero solo se considera pagada cuando el organizador registra el pago. Los reclamos sobre pagos, sorteos o premios deben dirigirse al organizador.',
      ],
    },
    {
      id: 'pagos',
      title: 'Pagos',
      paragraphs: [
        'Actualmente Drawly no procesa, recibe ni custodia dinero. El pago de cada boleta se acuerda y se hace directamente con el organizador.',
        'Si en el futuro Drawly habilita pagos en línea, se informarán las condiciones adicionales antes de que estén disponibles.',
      ],
    },
    {
      id: 'sorteos-con-loteria',
      title: 'Sorteos con lotería',
      paragraphs: [
        'Cuando una rifa declara que juega con una lotería, el número ganador corresponde a las últimas cifras del premio mayor de esa lotería en la fecha del sorteo. El organizador registra el resultado y puede enlazar la publicación oficial; en caso de diferencia, prevalece el resultado oficial de la lotería.',
        'Si el número ganador no estaba pagado, la rifa no se cierra y el organizador decide cómo continuar según las condiciones que haya anunciado.',
      ],
    },
    {
      id: 'usos-prohibidos',
      title: 'Usos prohibidos',
      paragraphs: ['No está permitido usar Drawly para:'],
      items: [
        'Ofrecer rifas inexistentes, engañosas o con premios que no se van a entregar.',
        'Operar juegos de suerte y azar sin las autorizaciones exigidas por la ley.',
        'Recolectar datos personales con fines distintos a la gestión de la rifa.',
        'Publicar contenido ilegal, ofensivo o que infrinja derechos de terceros.',
        'Intentar acceder a cuentas o datos ajenos, o afectar el funcionamiento de la plataforma.',
      ],
    },
    {
      id: 'contenido',
      title: 'Contenido que publicas',
      paragraphs: [
        'El organizador conserva los derechos sobre los textos y fotos que publica, garantiza que puede usarlos y autoriza a Drawly a mostrarlos en la plataforma y en las páginas públicas de sus rifas mientras estén activas.',
      ],
    },
    {
      id: 'servicio',
      title: 'Disponibilidad del servicio',
      paragraphs: [
        'Drawly está en desarrollo activo. Hacemos lo razonable para que funcione de forma continua y segura, pero no garantizamos que esté libre de interrupciones o errores. Podemos agregar, cambiar o retirar funciones.',
      ],
    },
    {
      id: 'responsabilidad',
      title: 'Limitación de responsabilidad',
      paragraphs: [
        'En la medida en que la ley lo permita, Drawly no responde por el incumplimiento de los organizadores, por el dinero entregado a ellos, por la entrega de premios ni por la falta de autorizaciones de una rifa. Nada en estos términos limita los derechos que la ley de protección al consumidor (Ley 1480 de 2011) reconoce de forma irrenunciable.',
      ],
    },
    {
      id: 'suspension',
      title: 'Suspensión y terminación',
      paragraphs: [
        'Podemos suspender o cerrar cuentas y retirar rifas que incumplan estos términos o la ley, o cuando lo ordene una autoridad. Puedes dejar de usar Drawly en cualquier momento y pedir que eliminemos tu cuenta por el canal de contacto.',
      ],
    },
    {
      id: 'cambios',
      title: 'Cambios a estos términos',
      paragraphs: [
        'Podemos actualizar estos términos. Publicaremos la nueva versión con su fecha y, si el cambio es importante, lo avisaremos dentro de la plataforma. Seguir usando Drawly después de la actualización implica aceptarla.',
      ],
    },
    {
      id: 'ley-aplicable',
      title: 'Ley aplicable',
      paragraphs: [
        'Estos términos se rigen por las leyes de la República de Colombia. Las controversias se resolverán ante las autoridades competentes de Colombia.',
      ],
    },
  ],
};
