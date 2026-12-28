// The pixel scenes by id (lib/pixel-scene.js PLACES lists them with their names and places). Each: { horizon, ground?,
// starsTo?, cloudTo?, bolt?, anchor?, ownHaze?, body?(phase), build(env) -> { layers } } (see lib/pixel-draw.js).
import haLong from './ha-long.js'
import haNoi from './ha-noi.js'
import hoChiMinhCity from './ho-chi-minh-city.js'
import hoiAn from './hoi-an.js'
import lamVienSquare from './lam-vien-square.js'
import tokyo from './tokyo.js'
import paris from './paris.js'
import moscow from './moscow.js'
import singapore from './singapore.js'
import hongKong from './hong-kong.js'

export const SCENE_DRAW = {
  'lam-vien-square': lamVienSquare,
  'ho-chi-minh-city': hoChiMinhCity,
  'ha-noi': haNoi,
  'ha-long': haLong,
  'hoi-an': hoiAn,
  tokyo,
  paris,
  moscow,
  singapore,
  'hong-kong': hongKong,
}
