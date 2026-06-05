/**
 * Geografía del Ecuador: todas las provincias con sus cantones oficiales.
 * Fuente: División político-administrativa del Ecuador (INEC).
 *
 * Usado para:
 *  – dropdowns de Provincia / Ciudad en formularios
 *  – normalización de datos incorrectos (ej. "Cuenca" guardado como provincia)
 *  – jerarquía visual Provincia → Cantón → Comunidad en ZonasPage
 */
export const ECUADOR_GEO = {
  'Azuay': [
    'Camilo Ponce Enríquez','Chordeleg','Cuenca','El Pan','Girón',
    'Guachapala','Gualaceo','Nabón','Oña','Paute','Pucará',
    'San Fernando','Santa Isabel','Sevilla de Oro','Sígsig',
  ],
  'Bolívar': [
    'Caluma','Chillanes','Chimbo','Echeandía','Guaranda','Las Naves','San Miguel',
  ],
  'Cañar': [
    'Azogues','Biblián','Cañar','Déleg','El Tambo','La Troncal','Suscal',
  ],
  'Carchi': [
    'Bolívar','Espejo','Mira','Montúfar','San Pedro de Huaca','Tulcán',
  ],
  'Chimborazo': [
    'Alausí','Chambo','Chunchi','Colta','Cumandá','Guamote','Guano',
    'Pallatanga','Penipe','Riobamba',
  ],
  'Cotopaxi': [
    'La Maná','Latacunga','Pangua','Pujilí','Salcedo','Saquisilí','Sigchos',
  ],
  'El Oro': [
    'Arenillas','Atahualpa','Balsas','Chilla','El Guabo','Huaquillas',
    'Las Lajas','Machala','Marcabelí','Pasaje','Piñas','Portovelo',
    'Santa Rosa','Zaruma',
  ],
  'Esmeraldas': [
    'Atacames','Eloy Alfaro','Esmeraldas','Muisne','Quinindé','Rioverde','San Lorenzo',
  ],
  'Galápagos': [
    'Isabela','San Cristóbal','Santa Cruz',
  ],
  'Guayas': [
    'Alfredo Baquerizo Moreno','Balao','Balzar','Colimes','Daule','Durán',
    'El Empalme','El Triunfo','General Antonio Elizalde','Guayaquil',
    'Isidro Ayora','Lomas de Sargentillo','Milagro','Naranjal','Naranjito',
    'Nobol','Palestina','Pedro Carbo','Playas','Samborondón',
    'San Jacinto de Yaguachi','Santa Lucía','Simón Bolívar',
  ],
  'Imbabura': [
    'Antonio Ante','Cotacachi','Ibarra','Otavalo','Pimampiro',
    'San Miguel de Urcuquí',
  ],
  'Loja': [
    'Calvas','Catamayo','Célica','Chaguarpamba','Espíndola','Gonzanamá',
    'Loja','Macará','Olmedo','Paltas','Pindal','Puyango','Quilanga',
    'Saraguro','Sozoranga','Zapotillo',
  ],
  'Los Ríos': [
    'Baba','Babahoyo','Buena Fé','Mocache','Montalvo','Palenque',
    'Puebloviejo','Quevedo','Quinsaloma','Urdaneta','Valencia','Ventanas','Vinces',
  ],
  'Manabí': [
    '24 de Mayo','Bolívar','Chone','El Carmen','Flavio Alfaro','Jama',
    'Jaramijó','Jipijapa','Junín','Manta','Montecristi','Olmedo','Paján',
    'Pedernales','Pichincha','Portoviejo','Rocafuerte','San Vicente',
    'Santa Ana','Sucre','Tosagua',
  ],
  'Morona Santiago': [
    'Gualaquiza','Huamboya','Limón Indanza','Logroño','Macas',
    'Pablo Sexto','Palora','San Juan Bosco','Santiago','Sucúa','Taisha','Tiwintza',
  ],
  'Napo': [
    'Archidona','Carlos Julio Arosemena Tola','El Chaco','Quijos','Tena',
  ],
  'Orellana': [
    'Aguarico','Francisco de Orellana','La Joya de los Sachas','Loreto',
  ],
  'Pastaza': [
    'Arajuno','Mera','Pastaza','Santa Clara',
  ],
  'Pichincha': [
    'Cayambe','Mejía','Pedro Moncayo','Pedro Vicente Maldonado',
    'Puerto Quito','Quito','Rumiñahui','San Miguel de los Bancos',
  ],
  'Santa Elena': [
    'La Libertad','Salinas','Santa Elena',
  ],
  'Santo Domingo de los Tsáchilas': [
    'La Concordia','Santo Domingo',
  ],
  'Sucumbíos': [
    'Cascales','Cuyabeno','Gonzalo Pizarro','Nueva Loja',
    'Putumayo','Shushufindi','Sucumbíos',
  ],
  'Tungurahua': [
    'Ambato','Baños de Agua Santa','Cevallos','Mocha','Patate',
    'Quero','San Pedro de Pelileo','Santiago de Píllaro','Tisaleo',
  ],
  'Zamora Chinchipe': [
    'Centinela del Cóndor','Chinchipe','El Pangui','Nangaritza',
    'Palanda','Paquisha','Yacuambi','Yantzaza','Zamora',
  ],
}

/**
 * Mapa cantón (lowercase) → provincia real.
 * Permite corregir datos donde se guardó el cantón como provincia
 * (ej. "Cuenca" como provincia → normaliza a "Azuay").
 */
export const CANTON_TO_PROV = (() => {
  const map = {}
  for (const [prov, cantons] of Object.entries(ECUADOR_GEO)) {
    for (const cant of cantons) map[cant.toLowerCase()] = prov
  }
  return map
})()

/**
 * Lista ordenada de provincias.
 */
export const PROVINCIAS = Object.keys(ECUADOR_GEO).sort((a, b) => a.localeCompare(b, 'es'))

/**
 * Cantones de una provincia ordenados alfabéticamente.
 * @param {string} provincia
 * @returns {string[]}
 */
export function cantonesDe(provincia) {
  if (!provincia || !ECUADOR_GEO[provincia]) return []
  return [...ECUADOR_GEO[provincia]].sort((a, b) => a.localeCompare(b, 'es'))
}
