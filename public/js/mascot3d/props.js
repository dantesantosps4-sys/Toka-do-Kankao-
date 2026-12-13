// Objetos 3D separados usados pelas animações da loja (o GLB do mascote não tem acessórios).
// Cada prop é preso a um osso real do rig; a posição foi calibrada visualmente com o clipe correspondente.
import { Group, Mesh, BoxGeometry, CylinderGeometry, TorusGeometry, CircleGeometry, MeshStandardMaterial, MeshPhysicalMaterial, DoubleSide } from 'three';

const mat = (color, o = {}) => new MeshStandardMaterial({ color, roughness: .6, metalness: 0, ...o });
const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const me = new Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); g.add(me); return me; };

function box() {
  const g = new Group(), kraft = mat(0xc89d62, { roughness: .8 });
  add(g, new BoxGeometry(.16, .11, .12), kraft);
  add(g, new BoxGeometry(.03, .002, .121), mat(0xeadcb6), 0, .056, 0);
  add(g, new BoxGeometry(.05, .035, .002), mat(0xffffff), .035, .0, .061);
  add(g, new BoxGeometry(.03, .004, .002), mat(0x2d2dff), .035, .008, .0625);
  return g;
}
function bag() {
  const g = new Group();
  add(g, new BoxGeometry(.1, .13, .05), mat(0x2d2dff, { roughness: .5 }));
  add(g, new BoxGeometry(.1, .018, .0505), mat(0xfafa1b), 0, .03, 0);
  const h1 = add(g, new TorusGeometry(.03, .004, 8, 20, Math.PI), mat(0xfafa1b), 0, .065, .0);
  add(g, new CylinderGeometry(.0001, .0001, .0001), mat(0x000000));
  return g;
}
function can() {
  const g = new Group();
  add(g, new CylinderGeometry(.034, .034, .06, 24), mat(0xd8dae6, { metalness: .7, roughness: .35 }));
  add(g, new CylinderGeometry(.0345, .0345, .036, 24), mat(0x2d2dff, { roughness: .5 }), 0, 0, 0);
  add(g, new CylinderGeometry(.0348, .0348, .008, 24), mat(0xfafa1b), 0, .01, 0);
  add(g, new CylinderGeometry(.036, .036, .006, 24), mat(0xb9bccd, { metalness: .8, roughness: .3 }), 0, .033, 0);
  add(g, new TorusGeometry(.03, .0025, 8, 20, Math.PI), mat(0xb9bccd, { metalness: .8 }), 0, .036, 0, 0, 0, 0);
  return g;
}
function basket() {
  const g = new Group(), m = mat(0x383a66, { roughness: .7 });
  add(g, new BoxGeometry(.17, .008, .12), m, 0, -.025, 0);
  add(g, new BoxGeometry(.17, .05, .008), m, 0, 0, .056); add(g, new BoxGeometry(.17, .05, .008), m, 0, 0, -.056);
  add(g, new BoxGeometry(.008, .05, .12), m, .081, 0, 0); add(g, new BoxGeometry(.008, .05, .12), m, -.081, 0, 0);
  add(g, new BoxGeometry(.17, .006, .006), mat(0xfafa1b), 0, .026, .056);
  return g;
}
function magnifier() {
  const g = new Group();
  add(g, new TorusGeometry(.04, .007, 12, 32), mat(0xfafa1b, { metalness: .2, roughness: .35 }));
  add(g, new CircleGeometry(.04, 32), new MeshPhysicalMaterial({ color: 0xbfe3ff, transparent: true, opacity: .28, roughness: .05, side: DoubleSide }));
  add(g, new CylinderGeometry(.007, .008, .075, 12), mat(0x1818b4), 0, -.078, 0);
  return g;
}

function hammer() {
  const g = new Group();
  add(g, new CylinderGeometry(.008, .009, .11, 10), mat(0x8a5a2b), 0, 0, 0);
  add(g, new BoxGeometry(.06, .028, .028), mat(0x9ea3b8, { metalness: .8, roughness: .35 }), 0, .062, 0);
  return g;
}

// nome → { make, bone, pos, rot, scale }  (pos/rot no espaço local do osso)
export const PROP_DEFS = {
  box: { make: box, bone: 'chest', pos: [0.0, -.1, .2], rot: [0, 0, 0], scale: 1.5 },
  bag: { make: bag, bone: 'elbowL', pos: [.07, .1, .02], rot: [0, 0, .2], scale: 1.45 },
  can: { make: can, bone: 'elbowL', pos: [.07, .1, .02], rot: [0, 0, .3], scale: 1.7 },
  basket: { make: basket, bone: 'chest', pos: [0, -.15, .24], rot: [.15, 0, 0], scale: 1.4 },
  hammer: { make: hammer, bone: 'elbowL', pos: [.07, .1, .02], rot: [.4, 0, .3], scale: 1.6 },
  magnifier: { make: magnifier, bone: 'elbowL', pos: [.07, .1, .02], rot: [0, 0, 0], scale: 1.8 },
};

export class MascotProps {
  constructor(bones) {
    this.items = {};
    for (const [name, d] of Object.entries(PROP_DEFS)) {
      const obj = d.make(), holder = new Group(); holder.add(obj); if (d.bone === 'elbowL') obj.traverse((o) => { if (o.isMesh) { o.renderOrder = 10; [].concat(o.material).forEach((m) => { m.depthTest = false; }); } }); holder.position.set(...d.pos); holder.rotation.set(...d.rot); holder.visible = false; holder.userData.s = d.scale || 1; holder.scale.setScalar(0.0001);
      (bones[d.bone] || bones.chest).add(holder); this.items[name] = { holder, target: 0, cur: 0 };
    }
  }
  show(names = []) { for (const k in this.items) this.items[k].target = names.includes(k) ? 1 : 0; }
  update(dt) {
    for (const k in this.items) { const it = this.items[k]; it.cur += (it.target - it.cur) * Math.min(1, dt * 9); if (Math.abs(it.target - it.cur) < .004) it.cur = it.target; it.holder.visible = it.cur > .01; it.holder.scale.setScalar(Math.max(.0001, it.cur * it.holder.userData.s)); }
  }
}
