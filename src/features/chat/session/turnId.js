// token scelto dal client per un turno: lo Stop lo nomina, cosi' non si perde
// ne' colpisce un altro turno (il server lo ricorda anche se arriva prima)
export const createTurnId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
