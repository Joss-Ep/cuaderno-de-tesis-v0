'use strict';

const readingContent = {
  guides: {
    tema: {
      label: 'Guía · Metodología',
      title: 'De una idea a una pregunta',
      intro: 'La delimitación te ayuda a decidir qué observarás y qué información necesitas para responder.',
      service: 'metodologia',
      sections: [
        ['Escribe el fenómeno que te interesa', 'Empieza en lenguaje sencillo. Por ejemplo, «Quiero saber cómo perciben los usuarios la atención de un centro de salud». Reemplaza expresiones amplias como «la calidad en salud» por lo que realmente puedes observar.'],
        ['Identifica a quiénes, dónde y cuándo', 'Indica la población o unidad de estudio, el lugar y el periodo. Revisa si podrás acceder a las fuentes y si cuentas con las autorizaciones correspondientes.'],
        ['Formula una pregunta y contrástala con tu objetivo', 'Comprueba que pregunta y objetivo incluyen el mismo fenómeno y alcance. Si preguntas por una relación, tu objetivo debe examinar esa relación y el análisis debe ajustarse al diseño.'],
        ['Prueba con un ejemplo', '«¿Qué relación existe entre la gestión administrativa y la satisfacción de los usuarios de un centro de salud de Carhuaz en 2025?» Antes de usarla, verifica las variables, la población, el lugar y el año de tu estudio.'],
      ],
    },
    metodo: {
      label: 'Guía · Diseño',
      title: 'Elegir el método',
      intro: 'Tus objetivos indican qué información necesitas. El diseño determina cómo la obtendrás y qué podrás afirmar.',
      service: 'metodologia',
      sections: [
        ['Precisa lo que quieres responder', 'Describir una situación, explorar experiencias, estudiar asociaciones y evaluar efectos requieren decisiones distintas. Identifica el alcance que justifica tu pregunta.'],
        ['Define de dónde saldrán los datos', 'Aclara quiénes o qué serán observados, qué registros o participantes necesitas y cómo se seleccionarán. Antes de decidir el instrumento, revisa qué acceso tendrás.'],
        ['Conecta instrumento y análisis', 'Cada indicador o pregunta del instrumento debe aportar información al objetivo. Antes de aplicar la versión final, revisa si las respuestas permitirán el análisis previsto.'],
        ['Revisa la coherencia', 'Compara título, problema, objetivos, diseño, instrumento y análisis. Si cambia la población o el periodo, actualiza las partes que dependan de ese cambio.'],
      ],
    },
    resultados: {
      label: 'Guía · Análisis',
      title: 'Presentar resultados',
      intro: 'Ordena los hallazgos para que quien lee pueda seguir la relación entre cada objetivo y su resultado.',
      service: 'resultados',
      sections: [
        ['Trabaja por objetivo', 'Identifica qué observaciones y qué análisis responden a cada objetivo. Presenta primero lo que el lector necesita para entender el resultado.'],
        ['Elige qué debe mostrar cada tabla o figura', 'Una tabla sirve para consultar valores exactos. Una figura ayuda a observar distribuciones, relaciones o tendencias. Usa títulos que indiquen qué se presenta y aclara las unidades.'],
        ['Interpreta el estadístico dentro de su contexto', 'Explica la dirección y la magnitud cuando corresponda. Señala el método, la muestra analizada y la incertidumbre que pueda afectar la lectura.'],
        ['Alinea el lenguaje con el diseño', 'Una asociación observada puede describirse como relación. Una conclusión causal exige que el diseño y el análisis permitan sostenerla.'],
      ],
    },
  },
  cases: {
    proyecto: {
      label: 'Ejemplo de trabajo · Proyecto',
      title: 'De un tema amplio a un proyecto delimitado',
      intro: 'Situación ilustrativa. Una estudiante tiene un primer tema sobre satisfacción del usuario y debe formular su proyecto de tesis.',
      service: 'metodologia',
      sections: [
        ['Qué se revisaría', 'El tema inicial, el formato de la universidad y la disponibilidad de participantes o registros.'],
        ['Cómo se abordaría', 'Se revisaría el alcance de la pregunta y se comprobaría su correspondencia con los objetivos, las variables y el diseño.'],
        ['Qué podría preparar para su revisión', 'Una matriz de consistencia comentada y una lista de decisiones para conversar con su asesor.'],
      ],
    },
    analisis: {
      label: 'Ejemplo de trabajo · Resultados',
      title: 'De la base de datos a un informe claro',
      intro: 'Situación ilustrativa. Un estudiante ya aplicó su encuesta y tiene respuestas en una hoja de cálculo.',
      service: 'estadistica',
      sections: [
        ['Qué se revisaría', 'Ítems, escala, codificación, casos incompletos y objetivos del informe.'],
        ['Cómo se abordaría', 'Se documentaría la limpieza y se decidiría el análisis a partir del diseño, las escalas y los supuestos que correspondan.'],
        ['Qué podría preparar para su revisión', 'Tablas por objetivo, gráficos pertinentes y un texto que explique cada resultado con sus límites.'],
      ],
    },
    defensa: {
      label: 'Ejemplo de trabajo · Sustentación',
      title: 'Del informe a una defensa con estructura',
      intro: 'Situación ilustrativa. Una tesista tiene el informe listo y debe preparar su exposición.',
      service: 'sustentacion',
      sections: [
        ['Qué se revisaría', 'El informe, el formato de presentación, la duración disponible y las observaciones recibidas.'],
        ['Cómo se abordaría', 'Se ajustaría el guion para conectar problema, método y hallazgos. Luego se practicarían preguntas sobre decisiones, interpretación y limitaciones.'],
        ['Qué podría preparar para su revisión', 'Un esquema de diapositivas, un guion breve y preguntas para practicar antes de sustentar.'],
      ],
    },
  },
  info: {
    privacidad: {
      label: 'Información del sitio',
      title: 'Privacidad de tu consulta',
      intro: 'Este sitio prepara un borrador en tu navegador para que puedas enviarlo por WhatsApp.',
      sections: [
        ['Qué hace el cotizador', 'Los campos se usan para construir el borrador. El sitio no guarda los datos del formulario ni recibe archivos.'],
        ['Qué ocurre al abrir WhatsApp', 'El texto se transfiere al enlace de WhatsApp que eliges. Puedes revisarlo y editarlo antes de enviarlo. Los archivos se adjuntan en el chat.'],
        ['Qué conviene compartir', 'Usa solo los datos necesarios para revisar el encargo. Si tu base incluye nombres o identificadores de participantes, comparte una copia anonimizada cuando corresponda.'],
      ],
    },
  },
};
