// Every space the viewer can show. `ready: false` hides it from the room picker
// until its config is finished; ?room=<id> still loads it for development.
export const ROOMS = [
  { id: 'doble-standard', ready: true, name: { es: 'Doble Standard', ca: 'Doble Standard', en: 'Doble Standard' } },
  { id: 'doble-superior', ready: true, name: { es: 'Doble Superior', ca: 'Doble Superior', en: 'Doble Superior' } },
  { id: 'triple', ready: true, name: { es: 'Habitación Triple', ca: 'Habitació Triple', en: 'Triple Room' } },
  { id: 'suite', ready: true, name: { es: 'Suite', ca: 'Suite', en: 'Suite' } },
  { id: 'restaurante', ready: true, name: { es: 'Restaurante El Motel', ca: 'Restaurant El Motel', en: 'El Motel Restaurant' } },
];
