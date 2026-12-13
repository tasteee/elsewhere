// Furniture from the existing catalog, placed by hand.
// Positions are meters; turn is rotation around the vertical
// axis. Emitters say what kind of light the model gives off.

const quarter = Math.PI/2

export const furnitureLayout = [
  {name:'Petal rug',model:'rugs/rug-scalloped-petal-rug.glb',position:[.15,.002,.1],turn:0},
  {name:'Sofa',model:'sofas/sofa-mid-century-three-seat.glb',position:[.15,0,-1.52],turn:0},
  {name:'Coffee table',model:'coffee-tables/coffee-table-shaker-rectangle.glb',position:[.15,0,.05],turn:0},
  {name:'Credenza',model:'media-consoles/media-console-low-modern-credenza.glb',position:[.15,0,1.68],turn:Math.PI},
  {
    name:'TV',
    model:'low-poly-tvs-and-gaming/low-poly-tv-43-inch.glb',
    position:[.4,.48,1.7],
    turn:Math.PI,
    emitter:{kind:'screen',power:5,range:5}
  },
  {name:'Pothos',model:'low-poly-houseplants/low-poly-trailing-pothos.glb',position:[-.5,.48,1.66],turn:Math.PI},
  {name:'Armchair',model:'armchairs/armchair-upholstered-reading.glb',position:[1.75,0,.55],turn:-quarter},
  {name:'Monstera',model:'low-poly-houseplants/low-poly-monstera.glb',position:[1.95,0,-.75],turn:.6},
  {
    name:'Floor lamp by the window',
    model:'low-poly-lamps/low-poly-paper-column-floor-lamp.glb',
    position:[2.22,0,-1.72],
    turn:0,
    emitter:{kind:'lamp',power:4,range:6,castsShadow:false}
  },
  {
    name:'Floor lamp in the corner',
    model:'low-poly-lamps/low-poly-paper-column-floor-lamp.glb',
    position:[-2.18,0,-1.7],
    turn:0,
    emitter:{kind:'lamp',power:4,range:6,castsShadow:false}
  },
  {name:'Side table',model:'side-tables/side-table-turned-spool.glb',position:[-1.22,0,-1.58],turn:0},
  {
    name:'Mushroom lamp',
    model:'low-poly-lamps/low-poly-mushroom-table-lamp.glb',
    position:[-1.22,.49,-1.58],
    turn:0,
    emitter:{kind:'lamp',power:2,range:4,castsShadow:true}
  },
  {name:'Bookcase',model:'bookcases/bookcase-low-cube-organizer.glb',position:[-2.28,0,.45],turn:quarter},
  {name:'Record player',model:'low-poly-audio/low-poly-record-player.glb',position:[-2.26,.85,.78],turn:quarter},
  {name:'Fiddle-leaf fig',model:'low-poly-houseplants/low-poly-fiddle-leaf-fig.glb',position:[-2.12,0,1.62],turn:0},
  {name:'Landscape frame',model:'framed-wall-pieces/wall-wide-landscape.glb',position:[-.05,1.5,-2],turn:0},
  {name:'Round mirror',model:'low-poly-wall-decor/low-poly-round-brass-mirror.glb',position:[-2.49,1.32,.3],turn:quarter},
  {
    name:'Globe string lights',
    model:'low-poly-christmas-string-lights/low-poly-christmas-lights-globe-g40.glb',
    position:[-1.75,2.42,-1.985],
    turn:0,
    emitter:{kind:'string',power:.03,range:2.6,lightOffset:[0,-.12,.5]}
  },
  {
    name:'Mini string lights',
    model:'low-poly-christmas-string-lights/low-poly-christmas-lights-mini-multicolor.glb',
    position:[-2.47,2.3,1.65],
    turn:quarter,
    emitter:{kind:'string',power:.012,range:2.4,lightOffset:[.5,-.12,0]}
  }
]
