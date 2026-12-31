/** Estados de México con la clave que usa el catálogo de FTC. */
export const estadosMexico: Record<string, string> = {
  AGU: 'Aguascalientes', BCN: 'Baja California', BCS: 'Baja California Sur', CAM: 'Campeche', CHP: 'Chiapas', CHH: 'Chihuahua', CMX: 'Ciudad de México',
  COA: 'Coahuila', COL: 'Colima', DUR: 'Durango', MEX: 'Estado de México', GUA: 'Guanajuato', GRO: 'Guerrero', HID: 'Hidalgo', JAL: 'Jalisco', MIC: 'Michoacán',
  MOR: 'Morelos', NAY: 'Nayarit', NLE: 'Nuevo León', OAX: 'Oaxaca', PUE: 'Puebla', QUE: 'Querétaro', ROO: 'Quintana Roo', SLP: 'San Luis Potosí', SIN: 'Sinaloa',
  SON: 'Sonora', TAB: 'Tabasco', TAM: 'Tamaulipas', TLA: 'Tlaxcala', VER: 'Veracruz', YUC: 'Yucatán', ZAC: 'Zacatecas',
}
export const nombreEstado = (clave: string | null | undefined) => (clave === 'DIF' ? 'Ciudad de México' : (clave && estadosMexico[clave]) || clave || '')
