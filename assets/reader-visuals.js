'use strict';

const readerVisuals = (() => {
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function panel(title) {
    const box = element('section', 'reader-visual');
    const heading = element('h3', 'visual-heading', title);
    box.append(heading);
    return box;
  }

  function refresh(node) {
    node.classList.remove('visual-change');
    requestAnimationFrame(() => requestAnimationFrame(() => node.classList.add('visual-change')));
  }

  function switches(title, labels, values) {
    const box = panel(title);
    const controls = element('div', 'visual-switches');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', title);
    const details = element('div', 'visual-detail');
    details.setAttribute('aria-live', 'polite');
    const lead = element('p', 'visual-lead');
    const copy = element('p', '');
    details.append(lead, copy);
    const buttons = labels.map((label, index) => {
      const button = element('button', 'filter', label);
      button.type = 'button';
      button.addEventListener('click', () => choose(index, true));
      controls.append(button);
      return button;
    });
    function choose(index, animate) {
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      lead.textContent = values[index][0];
      copy.textContent = values[index][1];
      if (animate) refresh(details);
    }
    choose(0, false);
    box.append(controls, details);
    return box;
  }

  function titles() {
    return switches('Del tema al título', ['Tema inicial', 'Título delimitado'], [
      ['«Los trámites municipales»', 'El tema orienta la búsqueda. Todavía quedan por definir las variables, las personas y el periodo.'],
      ['«Tiempo de atención y satisfacción de los usuarios de la oficina de trámites de una municipalidad distrital, 2027»', 'El título precisa las variables, el lugar y el año. Comprueba que los minutos de espera y los puntajes de satisfacción puedan vincularse por atención.'],
    ]);
  }

  function methods() {
    return switches('Una situación, tres enfoques', ['Cuantitativo', 'Cualitativo', 'Mixto'], [
      ['¿Se relacionan el tiempo de espera y la satisfacción?', 'Vincula minutos registrados y puntajes de encuesta del mismo usuario. La pregunta orienta hacia un diseño correlacional.'],
      ['¿Cómo viven los usuarios la espera en la oficina?', 'Entrevista a usuarios con experiencias diversas. Analiza los temas que aparecen en sus relatos y cómo describen la atención.'],
      ['¿Cómo ayudan los relatos a explicar el patrón de la encuesta?', 'Recoge primero los puntajes. Usa ese patrón para elegir a quiénes entrevistar e integra ambas fuentes al interpretar los hallazgos.'],
    ]);
  }

  function scatter() {
    const box = panel('Gráfico de dispersión interactivo');
    const plot = element('div', 'rank-chart');
    plot.setAttribute('role', 'group');
    plot.setAttribute('aria-label', 'Rangos simulados de gestión y satisfacción');
    const detail = element('p', 'visual-detail rank-detail');
    detail.setAttribute('aria-live', 'polite');
    const grid = element('div', 'rank-grid');
    const horizontals = element('div', 'rank-ticks rank-ticks-x');
    const verticals = element('div', 'rank-ticks rank-ticks-y');
    horizontals.setAttribute('aria-hidden', 'true');
    verticals.setAttribute('aria-hidden', 'true');
    for (let rank = 1; rank <= 5; rank += 1) {
      const offset = (rank - .5) * 20 + '%';
      const lineX = element('span', 'rank-line rank-line-x');
      lineX.style.left = offset;
      const lineY = element('span', 'rank-line rank-line-y');
      lineY.style.bottom = offset;
      grid.append(lineX, lineY);
      horizontals.append(element('span', '', String(rank)));
      verticals.prepend(element('span', '', String(rank)));
    }
    const points = rankExample.rows.map(([id, x, y, square], index) => {
      const dot = element('button', 'rank-dot', id);
      dot.type = 'button';
      dot.style.left = (Number(x) - .5) * 20 + '%';
      dot.style.bottom = (Number(y) - .5) * 20 + '%';
      dot.setAttribute('aria-label', 'Caso ' + id + ', gestión ' + x + ', satisfacción ' + y);
      dot.addEventListener('click', () => choose(index, true));
      grid.append(dot);
      return dot;
    });
    function choose(index, animate) {
      points.forEach((point, i) => point.setAttribute('aria-pressed', String(i === index)));
      const [id, x, y, square] = rankExample.rows[index];
      detail.textContent = 'Caso ' + id + ' · Gestión ' + x + ' · Satisfacción ' + y + ' · Diferencia al cuadrado ' + square + '.';
      if (animate) refresh(detail);
    }
    const n = rankExample.rows.length;
    const sum = rankExample.rows.reduce((total, row) => total + Number(row[3]), 0);
    const rho = (1 - 6 * sum / (n * (n ** 2 - 1))).toFixed(2).replace('.', ',');
    const note = element('p', 'visual-note', 'Datos simulados y sin empates. Selecciona un punto para ver sus rangos.');
    const equation = element('div', 'visual-equation');
    // MathML is static markup. All values derived from the data stay in text nodes.
    equation.innerHTML = '<math display="inline" aria-label="Rho es uno menos seis por la suma de las diferencias de rangos al cuadrado, dividido entre n por n al cuadrado menos uno"><mi>ρ</mi><mo>=</mo><mn>1</mn><mo>−</mo><mfrac><mrow><mn>6</mn><mo>∑</mo><msup><mi>d</mi><mn>2</mn></msup></mrow><mrow><mi>n</mi><mo>(</mo><msup><mi>n</mi><mn>2</mn></msup><mo>−</mo><mn>1</mn><mo>)</mo></mrow></mfrac></math>';
    equation.append(element('p', '', 'n = ' + n + ' · Σd² = ' + sum + ' · ρ = ' + rho));
    const source = element('a','text-link formula-source','Referencia del cálculo · McGill');
    source.href = 'https://www.math.mcgill.ca/dstephens/204/Handouts/Math204-Winter2026-Handouts-Part9.pdf#page=1';
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    plot.append(element('p','rank-axis-y','Satisfacción'), verticals, grid, horizontals, element('p','rank-axis-x','Gestión'));
    choose(0, false);
    box.append(note, plot, detail, equation, source);
    return box;
  }

  function defense(rows) {
    const box = panel('Tiempo por bloque');
    const total = rows.reduce((sum, [time]) => sum + Number.parseInt(time, 10), 0);
    box.append(element('p','visual-note','Guion ilustrativo de ' + total + ' minutos. Selecciona un bloque para ver qué presentar.'));
    const buttonsBox = element('div','defense-chart');
    buttonsBox.setAttribute('role','group');
    buttonsBox.setAttribute('aria-label','Bloques de la sustentación');
    const details = element('p','visual-detail');
    details.setAttribute('aria-live','polite');
    const max = Math.max(...rows.map(([time]) => Number.parseInt(time, 10)));
    const buttons = rows.map(([time, title], index) => {
      const button = element('button','defense-row');
      button.type = 'button';
      const track = element('span','defense-track');
      const bar = element('span','defense-bar');
      bar.style.setProperty('--portion', (100 * Number.parseInt(time, 10) / max) + '%');
      track.append(bar);
      button.append(element('span','defense-name',title),track,element('span','defense-time',time));
      button.addEventListener('click',() => choose(index,true));
      buttonsBox.append(button);
      return button;
    });
    function choose(index, animate) {
      buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
      details.textContent = rows[index][1] + ' · ' + rows[index][2];
      if (animate) refresh(details);
    }
    choose(0,false);
    box.append(buttonsBox,details);
    return box;
  }

  const modules = {
    titulos: titles,
    metodos: methods,
    spearman: scatter,
    defensa: (entry) => defense(entry.table.rows),
  };

  return { render: (entry) => modules[entry.visual]?.(entry) };
})();
