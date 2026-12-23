'use strict';

const rankExample = {
  caption: 'Rangos simulados y diferencia al cuadrado',
  columns: ['Caso', 'Gestión', 'Satisfacción', 'd²'],
  rows: [
    ['A', '1', '2', '1'],
    ['B', '2', '1', '1'],
    ['C', '3', '3', '0'],
    ['D', '4', '5', '1'],
    ['E', '5', '4', '1'],
  ],
};

const readingContent = {
  guides: {
    tema: {
      label: 'Guía · Metodología',
      title: 'Cómo delimitar tu tema',
      image: { name: 'guia-01', alt: 'Cuaderno con anotaciones junto a un lápiz y fichas de trabajo' },
      visual: 'titulos',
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
      image: { name: 'guia-02', alt: 'Instrumentos impresos y tarjetas de investigación sobre una mesa' },
      visual: 'metodos',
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
      image: { name: 'guia-03', alt: 'Borrador impreso con un gráfico de dispersión ilustrativo' },
      visual: 'spearman',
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
      label: 'Muestra de trabajo · Proyecto',
      title: 'De un tema amplio a un proyecto delimitado',
      image: { name: 'guia-01', alt: 'Cuaderno de investigación en un escritorio' },
      visual: 'titulos',
      intro: 'Ejemplo ficticio. El tema inicial es «los trámites municipales». Esta matriz muestra cómo acotarlo y alinear cada elemento.',
      service: 'metodologia',
      table: {
        caption: 'Mini matriz de consistencia',
        columns: ['Elemento', 'Aplicación en el ejemplo'],
        rows: [
          ['Título', 'Tiempo de atención y satisfacción de los usuarios de la oficina de trámites de una municipalidad distrital, 2027.'],
          ['Pregunta', '¿Qué relación existe entre el tiempo de atención y la satisfacción de los usuarios de esa oficina en 2027?'],
          ['Objetivo general', 'Determinar la relación entre el tiempo de atención y la satisfacción de los usuarios de esa oficina en 2027.'],
          ['Diseño y unidad', 'Cuantitativo, no experimental, transversal y correlacional. Cada unidad es un usuario atendido durante el periodo de campo.'],
          ['Indicadores', 'Minutos de espera registrados por atención y puntaje de satisfacción de una encuesta vinculada al mismo usuario.'],
        ],
      },
      sections: [
        ['Decisión verificable', 'Antes de arrancar, comprueba que puedes vincular ambos registros mediante un código de atención anonimizado. Si no puedes vincularlos, revisa el diseño y las fuentes antes de aprobar el plan de análisis.'],
      ],
    },
    analisis: {
      label: 'Muestra de trabajo · Resultados',
      title: 'De la base de datos a un resultado explicable',
      image: { name: 'guia-03', alt: 'Hoja impresa con un gráfico de resultados ilustrativo' },
      visual: 'spearman',
      intro: 'Cinco pares de puntajes ordinales simulados sin empates. El objetivo del ejercicio es mostrar el cálculo de Spearman.',
      service: 'estadistica',
      table: rankExample,
      sections: [
        ['Cálculo', 'Como no hay empates, la suma de las diferencias de rango al cuadrado es 4. Al sustituir en ρ = 1 − 6Σd²/[n(n² − 1)], con n = 5, se obtiene ρ = 0,80.'],
        ['Ejemplo de redacción', '«En los cinco pares simulados, la relación entre los rangos de gestión y satisfacción fue positiva (ρ = 0,80)». En un informe real, añade el tamaño de la muestra analizada y la inferencia que corresponda al diseño.'],
      ],
    },
    defensa: {
      label: 'Muestra de trabajo · Sustentación',
      title: 'Del informe a una defensa con estructura',
      image: { name: 'guia-02', alt: 'Documentos ordenados para preparar una exposición' },
      visual: 'defensa',
      intro: 'Guion ilustrativo para una exposición de ocho minutos. Ajusta la distribución al reglamento y al tiempo asignado.',
      service: 'sustentacion',
      table: {
        caption: 'Guion de ocho minutos',
        columns: ['Tiempo', 'Bloque', 'Qué explicar'],
        rows: [
          ['1 min', 'Problema', 'Qué estudiaste, en quiénes y por qué.'],
          ['1 min', 'Objetivo', 'Qué relación te propusiste examinar.'],
          ['2 min', 'Método', 'Diseño, participantes, instrumento y elección del análisis.'],
          ['2 min', 'Resultados', 'Un hallazgo por objetivo y la evidencia que lo sustenta.'],
          ['1 min', 'Conclusión', 'La respuesta a la pregunta de investigación.'],
          ['1 min', 'Alcance', 'Qué limitaciones afectan la interpretación.'],
        ],
      },
      sections: [
        ['Pregunta de práctica del jurado', '¿Por qué hablas de relación y evitas atribuir un efecto?'],
        ['Respuesta modelo', '«Observé las variables en un corte temporal y sin asignar una intervención. El análisis estima su asociación en la muestra. Para atribuir un efecto necesitaría un diseño que sostenga esa inferencia».'],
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
