'use strict';

const satisfactionRanks = [3, 1, 6, 4, 2, 8, 5, 10, 12, 7, 14, 9, 17, 11, 19, 15, 13, 20, 16, 18];
const rankRows = satisfactionRanks.map((satisfaction, index) => {
  const management = index + 1;
  return [String(management).padStart(2, '0'), management, satisfaction, (management - satisfaction) ** 2];
});
const rankCount = rankRows.length;
const rankSquareSum = rankRows.reduce((total, row) => total + row[3], 0);
const rankRho = (1 - 6 * rankSquareSum / (rankCount * (rankCount ** 2 - 1))).toFixed(3).replace('.', ',');
const rankExample = {
  caption: 'Rangos de gestión administrativa y satisfacción',
  columns: ['Caso', 'Gestión', 'Satisfacción', 'd²'],
  rows: rankRows,
};

const readingContent = {
  guides: {
    tema: {
      label: 'Guía · Metodología',
      title: 'Cómo delimitar tu tema',
      image: { name: 'guia-01', alt: 'Cuaderno con anotaciones junto a un lápiz y fichas de trabajo' },
      visual: 'titulos',
      intro: 'Parte de lo que te interesa y define con quiénes, dónde y cuándo puedes estudiarlo.',
      service: 'metodologia',
      sections: [
        ['Pon tu idea por escrito', 'Si te interesa la calidad de la atención en salud, empieza por algo que puedas estudiar, como la percepción de los usuarios sobre el tiempo de espera.'],
        ['Define a quiénes estudiarás', 'Precisa la población, el lugar y el periodo. Confirma que podrás consultar los registros o contactar a los participantes y que puedes obtener los permisos necesarios.'],
        ['Haz que la pregunta y el objetivo coincidan', 'Si la pregunta busca una relación entre dos variables, el objetivo debe nombrar esas mismas variables y referirse a la misma población y periodo.'],
        ['Lee una pregunta delimitada', '¿Qué relación existe entre el tiempo de espera y la satisfacción de los usuarios de la oficina de trámites de una municipalidad distrital durante 2027?'],
      ],
    },
    metodo: {
      label: 'Guía · Diseño',
      title: 'Elegir el método',
      image: { name: 'guia-02', alt: 'Instrumentos impresos y tarjetas de investigación sobre una mesa' },
      visual: 'metodos',
      intro: 'Elige cómo recogerás y analizarás la información que necesitas para responder tu pregunta.',
      service: 'metodologia',
      sections: [
        ['Vuelve a tu pregunta', 'Si quieres conocer cómo viven los usuarios la espera, puedes entrevistarles. Si quieres examinar su relación con la satisfacción, necesitas medir ambas variables en los mismos casos.'],
        ['Identifica tus fuentes', 'Decide a quiénes consultarás, qué registros necesitas y cómo seleccionarás los casos. Confirma qué información puedes obtener antes de elegir el instrumento.'],
        ['Comprueba qué información recoge el instrumento', 'Vincula cada pregunta del instrumento con un indicador. Revisa si las respuestas tendrán el formato que necesitas para tu análisis.'],
        ['Revisa el proyecto como un todo', 'Lee seguidos el título, la pregunta, los objetivos y el método. Si cambia la población o el periodo, revisa también el instrumento y el plan de análisis.'],
      ],
    },
    resultados: {
      label: 'Guía · Análisis',
      title: 'Presentar resultados',
      image: { name: 'guia-03', alt: 'Borrador impreso con un gráfico de dispersión ilustrativo' },
      visual: 'spearman',
      intro: 'Organiza tus hallazgos por objetivo y explica qué aporta cada tabla o figura.',
      service: 'resultados',
      sections: [
        ['Presenta el hallazgo que responde al objetivo', 'Indica qué observaciones analizaste y explica primero qué encontraste. Incluye luego los valores que respaldan esa lectura.'],
        ['Elige entre tabla y figura', 'Usa una tabla si el lector necesita comparar valores exactos. Usa una figura si necesita ver un patrón, como una tendencia o una relación entre variables.'],
        ['Explica el estadístico', 'Si reportas una correlación, indica el método, el número de casos y la dirección de la asociación. Incluye las medidas de incertidumbre que correspondan al análisis.'],
        ['Ajusta la conclusión al diseño', 'Si el estudio es correlacional, describe la asociación observada. Reserva las conclusiones causales para diseños y análisis que puedan respaldarlas.'],
      ],
    },
  },
  cases: {
    proyecto: {
      label: 'Ejemplo práctico · Proyecto',
      title: 'De un tema amplio a un proyecto delimitado',
      image: { name: 'guia-01', alt: 'Cuaderno de investigación en un escritorio' },
      visual: 'titulos',
      intro: 'Partimos de los trámites municipales y enfocamos el proyecto en el tiempo de espera y la satisfacción de los usuarios.',
      service: 'metodologia',
      table: {
        caption: 'Matriz de consistencia del ejemplo',
        columns: ['Elemento', 'Aplicación en el ejemplo'],
        rows: [
          ['Título', 'Tiempo de espera y satisfacción de los usuarios de la oficina de trámites de una municipalidad distrital, 2027.'],
          ['Pregunta', '¿Qué relación existe entre el tiempo de espera y la satisfacción de los usuarios de esa oficina en 2027?'],
          ['Objetivo general', 'Determinar la relación entre el tiempo de espera y la satisfacción de los usuarios de esa oficina en 2027.'],
          ['Diseño y unidad de análisis', 'Estudio cuantitativo, no experimental, transversal y correlacional. La unidad de análisis es el usuario atendido durante el trabajo de campo.'],
          ['Indicadores', 'Minutos transcurridos entre la llegada y el inicio de la atención, y puntaje de satisfacción del mismo usuario.'],
        ],
      },
      sections: [
        ['Qué comprobar antes de recoger los datos', 'Confirma que el tiempo de espera y la encuesta pueden vincularse con un mismo código de atención. Define cómo registrarás a cada usuario si acude más de una vez.'],
      ],
    },
    analisis: {
      label: 'Ejercicio de resultados estadísticos',
      title: 'Cómo calcular e interpretar la correlación de Spearman',
      image: { name: 'guia-03', alt: 'Hoja impresa con un gráfico de resultados ilustrativo' },
      visual: 'spearman',
      intro: 'Compara los rangos de gestión administrativa y satisfacción en ' + rankCount + ' casos. Explora el gráfico, comprueba el cálculo y lee cómo se reporta el resultado.',
      service: 'estadistica',
      table: rankExample,
      sections: [
        ['Cómo se obtiene el coeficiente', 'Resta los rangos de cada caso, eleva la diferencia al cuadrado y suma los resultados. En este ejercicio la suma es ' + rankSquareSum + '. Como los rangos no tienen empates, puedes usar la fórmula mostrada para obtener ρ = ' + rankRho + '.'],
        ['Cómo escribir el resultado', '«En los ' + rankCount + ' casos del ejercicio, la correlación de Spearman entre gestión administrativa y satisfacción fue positiva (ρ = ' + rankRho + '). Los casos con mayor rango de gestión tendieron a ubicarse también en rangos más altos de satisfacción».'],
      ],
    },
    defensa: {
      label: 'Ejemplo práctico · Sustentación',
      title: 'Del informe a una defensa con estructura',
      image: { name: 'guia-02', alt: 'Documentos ordenados para preparar una exposición' },
      visual: 'defensa',
      intro: 'Usa este guion de ocho minutos para ensayar tu defensa. Ajusta los bloques al tiempo que te asigne tu universidad.',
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
        ['Una pregunta del jurado', '¿Tu estudio permite decir que una variable afecta a la otra?'],
        ['Respuesta modelo', '«Medí ambas variables en un solo periodo y sin intervenir en ellas. El análisis me permite estimar su asociación. Para hablar de un efecto necesitaría un diseño que permita evaluar esa relación causal».'],
      ],
    },
  },
  info: {
    privacidad: {
      label: 'Información del sitio',
      title: 'Privacidad de tu consulta',
      intro: 'El cotizador prepara en tu navegador el mensaje que puedes enviar por WhatsApp.',
      sections: [
        ['Datos del formulario', 'Usamos los campos para preparar el mensaje en esta página. El sitio no almacena tus respuestas ni recibe archivos.'],
        ['Envío por WhatsApp', 'Al abrir WhatsApp, puedes revisar o editar el borrador antes de enviarlo. Adjunta los documentos en el chat.'],
        ['Documentos y bases de datos', 'Comparte solo lo necesario para revisar tu consulta. Si vas a enviar una base de datos, prepara una copia sin nombres ni otros identificadores de los participantes.'],
      ],
    },
  },
};
