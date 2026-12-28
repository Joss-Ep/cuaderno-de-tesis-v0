'use strict';

const { HttpError, text } = require('./http');

const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function identifier(value) {
  if (typeof value !== 'string' || !uuidPattern.test(value)) throw new HttpError(400, 'Identificador no válido.');
  return value;
}

function userName(value) {
  const username = text(value, 40, 'usuario', true).toLowerCase();
  if (!/^[a-z0-9_][a-z0-9_.-]{2,39}$/.test(username)) {
    throw new HttpError(400, 'El usuario debe tener de 3 a 40 caracteres. Usa letras sin tilde, números, puntos o guiones.');
  }
  return username;
}

function emailAddress(value) {
  const email = text(value, 180, 'correo');
  if (email && !/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(email)) {
    throw new HttpError(400, 'Revisa el correo electrónico.');
  }
  return email;
}

module.exports = { identifier, userName, emailAddress };
