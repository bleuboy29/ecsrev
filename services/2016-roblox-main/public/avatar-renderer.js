// services/2016-roblox-main/public/avatar-renderer.js
// Browser avatar renderer. Draws the player from /RIg.obj with their body colours and the face from
// /BaconRig1_diff.png (Three.js), then uploads two PNGs (full body + headshot) to /api/avatar-render.
// Runs only when the avatar is "stale" (changed or never drawn).
(function () {
  if (window.__avatarRenderer) return;
  window.__avatarRenderer = true;

  var FACING_DEFAULT = 1;    // used only if the face direction can't be detected: +1 front looks to +X, -1 to -X
  var RENDERER_VERSION = '10';   // raise this number after changing how the picture looks -> everyone's picture is redrawn once
  var SIZE = 420;            // output size in px
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var RIG_URL = '/RIg.obj', TEX_URL = '/BaconRig1_diff.png';
  var PARTS = { BaconRig1: 'leg', BaconRig2: 'leg', BaconRig3: 'arm', BaconRig4: 'arm', BaconRig5: 'torso', BaconRig6: 'head' };

  var HEX = { 1:'F2F3F3',5:'D7C59A',9:'E8BAC8',18:'CC8E69',21:'C4281C',23:'0D69AC',24:'F5CD30',26:'1B2A35',28:'287F47',37:'4B974B',
    38:'A05F35',101:'DA867A',102:'6E99CA',104:'6B327C',105:'E29B40',106:'DA8541',107:'008F9C',119:'A4BD47',125:'EAB892',135:'74869D',
    141:'27462D',151:'789082',153:'957977',192:'694028',194:'A3A2A5',199:'635F62',208:'E5E4DF',217:'7C5C46',226:'FDEA8D',
    1001:'F8F8F8',1002:'CDCDCD',1003:'111111',1004:'FF0000',1010:'0000FF',1011:'002060',1013:'04AFEC',1016:'FF66CC',1020:'00FF00',1032:'FF00BF' };
  function hexOf(id) { return '#' + (HEX[id] || 'A3A2A5'); }

  var busy = false, THREE = null, rigPromise = null, renderer = null;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = THREE_URL; s.onload = function () { ok(window.THREE); }; s.onerror = bad;
      document.head.appendChild(s);
    });
  }

  // ---- tiny OBJ parser: { group: {pos:[], nor:[], uv:[]} } as flat triangle lists ----
  function parseObj(text) {
    var V = [], N = [], T = [], groups = {}, cur = null;
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (l.charAt(0) === 'v' && l.charAt(1) === ' ') { var a = l.split(/\s+/); V.push([+a[1], +a[2], +a[3]]); }
      else if (l.indexOf('vn ') === 0) { var b = l.split(/\s+/); N.push([+b[1], +b[2], +b[3]]); }
      else if (l.indexOf('vt ') === 0) { var c = l.split(/\s+/); T.push([+c[1], +c[2]]); }
      else if (l.indexOf('g ') === 0 || l.indexOf('o ') === 0) { var name = l.slice(2).trim(); cur = groups[name] = groups[name] || { pos: [], nor: [], uv: [] }; }
      else if (l.indexOf('f ') === 0 && cur) {
        var t = l.split(/\s+/).slice(1).map(function (x) {
          var p = x.split('/'), vi = parseInt(p[0], 10), ti = p[1] ? parseInt(p[1], 10) : 0, ni = p[2] ? parseInt(p[2], 10) : 0;
          return { v: V[vi < 0 ? V.length + vi : vi - 1], t: ti ? T[ti < 0 ? T.length + ti : ti - 1] : null, n: ni ? N[ni < 0 ? N.length + ni : ni - 1] : null };
        });
        for (var k = 1; k < t.length - 1; k++) {
          [t[0], t[k], t[k + 1]].forEach(function (q) {
            if (!q.v) return;
            cur.pos.push(q.v[0], q.v[1], q.v[2]);
            var n = q.n || [0, 1, 0]; cur.nor.push(n[0], n[1], n[2]);
            var u = q.t || [0, 0]; cur.uv.push(u[0], u[1]);
          });
        }
      }
    }
    return groups;
  }

  function loadImage(url) {
    return new Promise(function (ok) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(null); };       // no texture -> avatar is drawn without a face, nothing breaks
      im.src = url;
    });
  }

  function loadRig() {
    if (!rigPromise) {
      rigPromise = Promise.all([
        fetch(RIG_URL).then(function (r) { if (!r.ok) throw new Error('rig ' + r.status); return r.text(); }).then(parseObj),
        loadImage(TEX_URL),
      ]).then(function (res) {
        var im = res[1], orig = null;
        if (im) {
          var c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
          var x = c.getContext('2d'); x.drawImage(im, 0, 0);
          try { orig = x.getImageData(0, 0, c.width, c.height); } catch (e) { orig = null; }
        }
        return { groups: res[0], tex: orig };
      });
    }
    return rigPromise;
  }

  // face pixels = dark pixels of the texture
  function darkness(d, i) { var lum = (d[i] + d[i + 1] + d[i + 2]) / 3; return Math.max(0, Math.min(1, (150 - lum) / 70)) * (d[i + 3] / 255); }

  // Which way does the face look? Sum of normals of head triangles that sit on dark texture pixels.
  function detectFacing(head, tex) {
    if (!head || !tex) return FACING_DEFAULT;
    var W = tex.width, H = tex.height, d = tex.data, sx = 0;
    for (var i = 0; i + 8 < head.pos.length; i += 9) {
      var uv = head.uv.slice(i / 9 * 6, i / 9 * 6 + 6);
      var u0 = Math.min(uv[0], uv[2], uv[4]), u1 = Math.max(uv[0], uv[2], uv[4]), v0 = Math.min(uv[1], uv[3], uv[5]), v1 = Math.max(uv[1], uv[3], uv[5]);
      var dark = 0;
      for (var a = 0; a <= 6; a++) for (var b = 0; b <= 6; b++) {
        var px = Math.min(W - 1, Math.floor((u0 + (u1 - u0) * a / 6) * W)), py = Math.min(H - 1, Math.floor((1 - (v0 + (v1 - v0) * b / 6)) * H));
        if (darkness(d, (py * W + px) * 4) > 0.5) dark++;
      }
      if (!dark) continue;
      var p = head.pos, e1 = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]], e2 = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
      var nx = e1[1] * e2[2] - e1[2] * e2[1];                   // x part of the face normal; sign depends on winding, fixed below with vertex normals
      var vn = head.nor[i] + head.nor[i + 3] + head.nor[i + 6];
      sx += (vn !== 0 ? Math.sign(vn) : Math.sign(nx)) * dark;
    }
    return sx === 0 ? FACING_DEFAULT : (sx > 0 ? 1 : -1);
  }

  // head texture: head colour everywhere, face drawn on top (dark texture pixels)
  function headTexture(tex, colorHex) {
    if (!tex) return null;
    var c = document.createElement('canvas'); c.width = tex.width; c.height = tex.height;
    var x = c.getContext('2d'), out = x.createImageData(tex.width, tex.height), d = tex.data, o = out.data;
    var col = new THREE.Color(colorHex), r = col.r * 255, g = col.g * 255, b = col.b * 255;
    for (var i = 0; i < d.length; i += 4) {
      var a = darkness(d, i);
      o[i] = r * (1 - a) + d[i] * a; o[i + 1] = g * (1 - a) + d[i + 1] * a; o[i + 2] = b * (1 - a) + d[i + 2] * a; o[i + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    var t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
  }

  // ---- clothes: Roblox 585x559 shirt/pants template, drawn onto the body parts ----
  var TW = 585, TH = 559;
  var TORSO_RECTS = { front: [231, 74, 128, 128], back: [427, 74, 128, 128], right: [165, 74, 64, 128], left: [361, 74, 64, 128], top: [231, 8, 128, 64], bottom: [231, 204, 128, 64] };
  function limbRects(isRight) {
    var x = isRight ? { left: 19, back: 85, right: 151, front: 217 } : { front: 308, left: 374, back: 440, right: 506 };
    var top = isRight ? 217 : 308;
    return { front: [x.front, 355, 64, 128], back: [x.back, 355, 64, 128], right: [x.right, 355, 64, 128], left: [x.left, 355, 64, 128], top: [top, 289, 64, 64], bottom: [top, 487, 64, 64] };
  }
  function loadClothes(s) {
    var out = { shirt: null, pants: null, tshirt: null };
    var jobs = [];
    if (s.shirt) jobs.push(loadImage('/api/item-image?id=' + s.shirt).then(function (im) { out.shirt = im; }));
    if (s.pants) jobs.push(loadImage('/api/item-image?id=' + s.pants).then(function (im) { out.pants = im; }));
    if (s.tshirt) jobs.push(loadImage('/api/item-image?id=' + s.tshirt).then(function (im) { out.tshirt = im; }));
    return Promise.all(jobs).then(function () { return out; });
  }
  // body colour everywhere, then the clothes on top (pants first, shirt over them)
  function clothTexture(colorHex, layers, decal) {
    var c = document.createElement('canvas'); c.width = TW; c.height = TH;
    var x = c.getContext('2d'); x.fillStyle = colorHex; x.fillRect(0, 0, TW, TH);
    layers.forEach(function (im) { if (im) x.drawImage(im, 0, 0, TW, TH); });
    if (decal) x.drawImage(decal, TORSO_RECTS.front[0], TORSO_RECTS.front[1], 128, 128);   // T-Shirt: front of the torso only
    var t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t;
  }
  // The hands are separate pieces of the arm mesh: returns 1 for every triangle that belongs to a hand (it stays skin colour)
  function handTriangles(g) {
    var parent = {}, keys = [], top = {};
    function find(k) { if (parent[k] === undefined) parent[k] = k; while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; }
    for (var i = 0; i < g.pos.length; i += 3) keys.push(g.pos[i].toFixed(3) + ',' + g.pos[i + 1].toFixed(3) + ',' + g.pos[i + 2].toFixed(3));
    for (var t = 0; t + 2 < keys.length; t += 3) { parent[find(keys[t + 1])] = find(keys[t]); parent[find(keys[t + 2])] = find(keys[t]); }
    var minY = Infinity, maxY = -Infinity;
    for (var v = 0; v < keys.length; v++) {
      var y = g.pos[v * 3 + 1], c = find(keys[v]);
      top[c] = top[c] === undefined ? y : Math.max(top[c], y); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    var out = [];
    for (var q = 0; q + 2 < keys.length; q += 3) out.push(top[find(keys[q])] < minY + (maxY - minY) * 0.45 ? 1 : 0);
    return out;
  }
  // every triangle gets the template square of the side it faces (front/back/left/right/top/bottom)
  function clothUV(g, rects, box, facing) {
    var uv = new Float32Array(g.pos.length / 3 * 2);
    var xa = facing > 0 ? box.min.x : -box.max.x, xb = facing > 0 ? box.max.x : -box.min.x;
    var sa = facing > 0 ? box.min.z : -box.max.z, sb = facing > 0 ? box.max.z : -box.min.z;
    var ya = box.min.y, yb = box.max.y;
    var xr = (xb - xa) || 1, sr = (sb - sa) || 1, yr = (yb - ya) || 1;
    function cl(v) { return Math.max(0.012, Math.min(0.988, v)); }
    for (var t = 0; t + 8 < g.pos.length; t += 9) {
      var nx = g.nor[t] + g.nor[t + 3] + g.nor[t + 6], ny = g.nor[t + 1] + g.nor[t + 4] + g.nor[t + 7], nz = g.nor[t + 2] + g.nor[t + 5] + g.nor[t + 8];
      var nf = nx * facing, ns = nz * facing, face;
      if (Math.abs(ny) >= Math.abs(nf) && Math.abs(ny) >= Math.abs(ns)) face = ny > 0 ? 'top' : 'bottom';
      else if (Math.abs(nf) >= Math.abs(ns)) face = nf > 0 ? 'front' : 'back';
      else face = ns > 0 ? 'right' : 'left';
      var R = rects[face];
      for (var k = 0; k < 3; k++) {
        var p = t + k * 3, xf = g.pos[p] * facing, s = g.pos[p + 2] * facing, y = g.pos[p + 1], u, v;
        if (face === 'front') { u = (sb - s) / sr; v = (yb - y) / yr; }
        else if (face === 'back') { u = (s - sa) / sr; v = (yb - y) / yr; }
        else if (face === 'right') { u = (xf - xa) / xr; v = (yb - y) / yr; }
        else if (face === 'left') { u = (xb - xf) / xr; v = (yb - y) / yr; }
        else if (face === 'top') { u = (sb - s) / sr; v = (xf - xa) / xr; }
        else { u = (sb - s) / sr; v = (xb - xf) / xr; }
        u = cl(u); v = cl(v);
        var i2 = (t / 3 + k) * 2;
        uv[i2] = (R[0] + u * R[2]) / TW;
        uv[i2 + 1] = 1 - (R[1] + v * R[3]) / TH;
      }
    }
    return uv;
  }

  // ---- hats ----
  function loadHats(ids) {
    return Promise.all((ids || []).map(function (id) {
      return fetch('/api/avatar-hat?id=' + id).then(function (r) { if (!r.ok) throw new Error('hat ' + id + ': ' + r.status); return r.json(); })
        .then(function (h) {
          return (h.texture ? loadImage(h.texture) : Promise.resolve(null)).then(function (im) {
            var parts = parseObj('g hat\n' + h.obj).hat;
            return { geo: parts, img: im, place: h.place };
          });
        })
        .catch(function (e) { console.warn('avatar renderer:', e); return null; });     // a broken hat never breaks the avatar
    })).then(function (list) { return list.filter(Boolean); });
  }

  // mesh space -> handle -> head (Roblox studs, front = -Z) -> rig space (front = facing * X)
  function hatMesh(hat, head, unit, facing, textures) {
    var p = hat.place, r = p.rot, g = hat.geo;
    function turn(x, y, z) { return [r[0] * x + r[3] * y + r[6] * z, r[1] * x + r[4] * y + r[7] * z, r[2] * x + r[5] * y + r[8] * z]; }  // inverse rotation
    var mid = [0, 0, 0];
    if (p.center) for (var a = 0; a < 3; a++) {
      var lo = Infinity, hi = -Infinity;
      for (var j = a; j < g.pos.length; j += 3) { lo = Math.min(lo, g.pos[j]); hi = Math.max(hi, g.pos[j]); }
      mid[a] = (lo + hi) / 2;
    }
    var pos = [], nor = [];
    for (var i = 0; i < g.pos.length; i += 3) {
      var v = turn((g.pos[i] - mid[0]) * p.scale[0] + p.offset[0] - p.pos[0], (g.pos[i + 1] - mid[1]) * p.scale[1] + p.offset[1] - p.pos[1], (g.pos[i + 2] - mid[2]) * p.scale[2] + p.offset[2] - p.pos[2]);
      pos.push(head.x - facing * (v[2] + p.head[2]) * unit, head.y + (v[1] + p.head[1]) * unit, head.z + facing * (v[0] + p.head[0]) * unit);
      var n = turn(g.nor[i], g.nor[i + 1], g.nor[i + 2]);
      nor.push(-facing * n[2], n[1], facing * n[0]);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
    var opts = { side: THREE.DoubleSide, alphaTest: 0.05 };
    if (hat.img) { var t = new THREE.Texture(hat.img); t.needsUpdate = true; textures.push(t); opts.map = t; }
    else opts.color = 0xa3a2a5;
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial(opts));
  }

  function buildAvatar(rig, colors, facing, clothes, hats) {
    var groups = rig.groups, root = new THREE.Group(), meta = {}, textures = [];
    Object.keys(PARTS).forEach(function (name) {
      var g = groups[name]; if (!g || !g.pos.length) return;       // a missing part is simply skipped
      var box = new THREE.Box3();
      for (var i = 0; i < g.pos.length; i += 3) box.expandByPoint(new THREE.Vector3(g.pos[i], g.pos[i + 1], g.pos[i + 2]));
      meta[name] = { box: box, c: box.getCenter(new THREE.Vector3()) };
    });
    var torsoZ = meta.BaconRig5 ? meta.BaconRig5.c.z : 0;
    Object.keys(meta).forEach(function (name) {
      var kind = PARTS[name], key;
      var isRight = (meta[name].c.z - torsoZ) * facing > 0;       // facing +X: the character's right side is +Z
      if (kind === 'leg') key = isRight ? 'rightLegColorId' : 'leftLegColorId';
      else if (kind === 'arm') key = isRight ? 'rightArmColorId' : 'leftArmColorId';
      else if (kind === 'torso') key = 'torsoColorId';
      else key = 'headColorId';
      var g = groups[name], geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2));
      var mat, layers = null, rects = null;
      if (clothes && (clothes.shirt || clothes.pants || clothes.tshirt) && kind !== 'head') {
        if (kind === 'torso') { rects = TORSO_RECTS; layers = [clothes.pants, clothes.shirt]; }
        else if (kind === 'arm') { rects = limbRects(isRight); layers = [clothes.shirt]; }
        else { rects = limbRects(isRight); layers = [clothes.pants]; }
        if (!layers.some(Boolean) && !(kind === 'torso' && clothes.tshirt)) { layers = null; rects = null; }
      }
      if (layers) {
        var ct = clothTexture(hexOf(colors[key]), layers, kind === 'torso' ? clothes.tshirt : null);
        textures.push(ct);
        geo.setAttribute('uv', new THREE.BufferAttribute(clothUV(g, rects, meta[name].box, facing), 2));
        mat = new THREE.MeshLambertMaterial({ map: ct });
      } else if (kind === 'head') {
        var t = headTexture(rig.tex, hexOf(colors[key]));
        if (t) textures.push(t);
        mat = t ? new THREE.MeshLambertMaterial({ map: t }) : new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(colors[key])) });
      } else mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(colors[key])) });
      if (layers && kind === 'arm') {                               // no sleeve on the hands
        var skin = new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(colors[key])) });
        handTriangles(g).forEach(function (hand, n) { geo.addGroup(n * 3, 3, hand); });
        mat = [mat, skin];
      }
      root.add(new THREE.Mesh(geo, mat));
    });
    var all = new THREE.Box3(); Object.keys(meta).forEach(function (n) { all.union(meta[n].box); });
    var headBox = new THREE.Box3();
    if (meta.BaconRig6) {
      var hb = meta.BaconRig6.box, unit = (hb.max.z - hb.min.z) / 1.2;        // one stud in rig units (a Roblox head is 1.2 wide)
      headBox.copy(hb);
      (hats || []).forEach(function (hat) {
        var m = hatMesh(hat, meta.BaconRig6.c, unit, facing, textures);
        m.geometry.computeBoundingBox(); all.union(m.geometry.boundingBox); headBox.union(m.geometry.boundingBox);
        root.add(m);
      });
    }
    var headSize = headBox.isEmpty() ? new THREE.Vector3() : headBox.getSize(new THREE.Vector3());
    return { root: root, textures: textures, head: meta.BaconRig6 ? meta.BaconRig6.c.clone() : new THREE.Vector3(),
             body: all.getCenter(new THREE.Vector3()), height: all.max.y - all.min.y,
             headSize: Math.max(headSize.x, headSize.y, headSize.z),
             headMid: headBox.isEmpty() ? 0 : headBox.getCenter(new THREE.Vector3()).y };
  }

  function shot(scene, camera) { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); }

  function drawBoth(rig, colors, clothes, hats) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE); renderer.setClearColor(0x000000, 0);
    }
    var facing = detectFacing(rig.groups.BaconRig6, rig.tex);
    var built = buildAvatar(rig, colors, facing, clothes, hats), scene = new THREE.Scene();
    scene.add(built.root);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b8b8, 0.55));     // soft base light, total stays below 1 so colours are not burnt out
    var sun = new THREE.DirectionalLight(0xffffff, 0.45); scene.add(sun);
    var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

    // full body, slightly turned like the Roblox avatar picture
    var b = built.body, d = built.height * 2.4, yaw = -0.45;
    cam.position.set(b.x + facing * Math.cos(yaw) * d, b.y + built.height * 0.08, b.z + Math.sin(yaw) * d * facing);
    cam.lookAt(b); sun.position.copy(cam.position).add(new THREE.Vector3(-3, 6, 0));
    var full = shot(scene, cam);

    // headshot: close-up, head turned a bit to the side like the Roblox headshot
    var h = built.head.clone(), hd = Math.max(3.3, built.headSize * 2.9), hy = 0.15;
    if (built.headMid) h.y = Math.max(h.y, built.headMid + 0.1);            // tall hats: move the camera up so they fit
    cam.position.set(h.x + facing * Math.cos(hy) * hd, h.y + 0.05, h.z + Math.sin(hy) * hd * facing);
    cam.lookAt(h.x, h.y - 0.1, h.z); sun.position.copy(cam.position).add(new THREE.Vector3(-2, 4, 0));
    var head = shot(scene, cam);

    built.root.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(function (m) { m.dispose(); }); } });
    built.textures.forEach(function (t) { t.dispose(); });
    return { render: full, headshot: head };
  }

  // preview of one clothing item on a white mannequin (used when uploading on the Develop page)
  window.__renderClothing = async function (assetType, url) {
    THREE = await loadThree();
    var rig = await loadRig(), im = await loadImage(url);
    if (!im) throw new Error('Cannot read the image');
    var colors = {};
    ['headColorId', 'torsoColorId', 'rightArmColorId', 'leftArmColorId', 'rightLegColorId', 'leftLegColorId'].forEach(function (k) { colors[k] = 1001; });
    var clothes = { shirt: assetType === 11 ? im : null, pants: assetType === 12 ? im : null, tshirt: assetType === 2 ? im : null };
    return drawBoth(rig, colors, clothes, []).render;
  };

  async function tick() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      var r = await fetch('/api/avatar-render', { credentials: 'same-origin' });
      if (!r.ok) return;                                   // not logged in -> nothing to do
      var seen = null; try { seen = localStorage.getItem('avatarRendererVer'); } catch (e) {}
      if (seen !== RENDERER_VERSION) {
        var rr = await fetch('/api/apisite/avatar/v1/avatar/redraw-thumbnail', { method: 'POST', credentials: 'same-origin' });
        if (rr.ok) { try { localStorage.setItem('avatarRendererVer', RENDERER_VERSION); } catch (e) {} r = await fetch('/api/avatar-render', { credentials: 'same-origin' }); if (!r.ok) return; }
      }
      var s = await r.json();
      if (!s.stale) return;
      THREE = await loadThree();
      var rig = await loadRig();
      var clothes = await loadClothes(s);
      var hats = await loadHats(s.hats);
      var out = drawBoth(rig, s.bodyColors || {}, clothes, hats);
      await fetch('/api/avatar-render', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: s.version, render: out.render, headshot: out.headshot }),
      });
    } catch (e) { console.warn('avatar renderer:', e); }
    finally { busy = false; }
  }

  tick();
  setInterval(tick, 5000);
})();
