'use strict';

const quoteTools = (() => {
  const contacts = Object.freeze({ principal: '51901702887', alternativo: '51935399058' });
  const services = Object.freeze({
    metodologia: 'Planteamiento y metodología',
    instrumentos: 'Instrumentos y piloto',
    estadistica: 'Análisis estadístico',
    resultados: 'Tablas y visualización',
    revision: 'Observaciones y formato',
    sustentacion: 'Preparación de sustentación',
    tema_titulo: 'Formulación de tema y título',
    proyecto_sin_titulo: 'Proyecto completo sin título',
    proyecto_con_titulo: 'Proyecto completo con título',
    informe_final: 'Informe final completo',
    integral: 'Acompañamiento integral de tesis',
    otro: 'Otro trabajo o consulta',
  });

  function clean(value, limit) {
    return String(value ?? '').trim().slice(0, limit).replace(/[\uD800-\uDFFF]/gu, '\uFFFD');
  }

  function isOther(value) {
    return String(value ?? '').trim().toLowerCase() === 'otro';
  }

  function academicField(selected, custom, length) {
    return isOther(selected) ? clean(custom, length) : clean(selected, length);
  }

  function buildMessage(fields, selectedService = '') {
    const name = clean(fields.nombre, 80);
    const career = academicField(fields.carrera, fields.carrera_otra, 100);
    const university = academicField(fields.universidad, fields.universidad_otra, 120);
    const service = clean(selectedService, 100) || (Object.hasOwn(services, fields.servicio) ? services[fields.servicio] : '');
    const stage = clean(fields.etapa, 90);
    const detail = clean(fields.detalle, 600);
    const date = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(fields.fecha, 10));
    const message = ['Hola, quisiera cotizar una asesoría con Ars Quaerendi.'];
    if (name) message.push('Nombre: ' + name);
    if (career) message.push('Carrera: ' + career);
    if (university) message.push('Universidad: ' + university);
    if (service) message.push('Servicio: ' + service);
    if (stage) message.push('Etapa: ' + stage);
    if (date) message.push('Fecha de entrega: ' + [date[3], date[2], date[1]].join('/'));
    if (detail) message.push('Consulta: ' + detail);
    return message.join('\n');
  }

  function whatsappUrl(contact, message) {
    const number = Object.hasOwn(contacts, contact) ? contacts[contact] : contacts.principal;
    return new URL('https://wa.me/' + number + (message ? '?text=' + encodeURIComponent(message) : '')).href;
  }

  return { services, isOther, buildMessage, whatsappUrl };
})();

if (typeof module === 'object' && module.exports) module.exports = quoteTools;
