// services/2016-roblox-main/public/avatar-renderer.js
// Browser avatar renderer. Draws the player from /RIg.obj with their body colours and the face from
// /BaconRig1_diff.png (Three.js), then uploads two PNGs (full body + headshot) to /api/avatar-render.
// Runs only when the avatar is "stale" (changed or never drawn).
(function () {
  if (window.__avatarRenderer) return;
  window.__avatarRenderer = true;

  var FACING_DEFAULT = 1;    // used only if the face direction can't be detected: +1 front looks to +X, -1 to -X
  var RIG_ITEM_ID = 9;           // catalog item "Default Rig" (/catalog/9/Default-Rig): worn -> the Bacon rig from RIg.obj, not worn -> classic blocky avatar
  var RENDERER_VERSION = '6';   // raise this number after changing how the picture looks -> everyone's picture is redrawn once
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


  // ---- pose (like the Roblox thumbnail): arms out and a bit forward, legs slightly apart ----
  // described in the character's own frame (front = +Z, character's right = -X)
  function localPose(kind, isRight) {
    var e = kind === 'arm' ? new THREE.Euler(-0.3, 0, isRight ? -0.6 : 0.6)
                           : new THREE.Euler(isRight ? -0.15 : 0.1, 0, isRight ? -0.12 : 0.12);
    return new THREE.Quaternion().setFromEuler(e);
  }
  // same pose for the rig, whose front is +X or -X (facing): turn it into the rig's world axes
  function worldPose(kind, isRight, facing) {
    var F = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), facing * Math.PI / 2);
    return F.clone().multiply(localPose(kind, isRight)).multiply(F.clone().invert());
  }

  // rounded box (soft cube like the Roblox thumbnail)
  function rbox(w, h, d, r) {
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    var W = w - 2 * r, H = h - 2 * r, sh = new THREE.Shape();
    sh.moveTo(-W / 2, -H / 2); sh.lineTo(W / 2, -H / 2); sh.lineTo(W / 2, H / 2); sh.lineTo(-W / 2, H / 2); sh.closePath();
    var g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, steps: 1 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return g;
  }

  // the face (eyes + smile) cut out of the rig texture, as a transparent sticker for the classic head
  function faceDecal(tex, headW, headH) {
    if (!tex) return null;
    var W = tex.width, H = tex.height, d = tex.data;
    var x0 = Math.floor(0.881 * W), x1 = Math.ceil(0.994 * W), y0 = Math.floor((1 - 0.959) * H), y1 = Math.ceil((1 - 0.771) * H);
    var bx0 = 1e9, bx1 = -1, by0 = 1e9, by1 = -1;
    for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
      if (darkness(d, (y * W + x) * 4) > 0.3) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    }
    if (bx1 < 0) return null;
    bx0 -= 2; by0 -= 2; bx1 += 2; by1 += 2;
    var cw = bx1 - bx0 + 1, ch = by1 - by0 + 1;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var cx = c.getContext('2d'), out = cx.createImageData(cw, ch);
    for (var yy = 0; yy < ch; yy++) for (var xx = 0; xx < cw; xx++) {
      var a = darkness(d, ((by0 + yy) * W + (bx0 + xx)) * 4), o = (yy * cw + xx) * 4;
      out.data[o] = out.data[o + 1] = out.data[o + 2] = 10; out.data[o + 3] = Math.round(a * 255);
    }
    cx.putImageData(out, 0, 0);
    var t = new THREE.CanvasTexture(c); t.needsUpdate = true;
    var iw = x1 - x0, ih = y1 - y0;
    var plane = new THREE.Mesh(new THREE.PlaneGeometry(headW * cw / iw, headH * ch / ih),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    plane.userData.offx = ((bx0 + bx1) / 2 - (x0 + x1) / 2) / iw * headW;
    plane.userData.offy = -((by0 + by1) / 2 - (y0 + y1) / 2) / ih * headH;
    plane.userData.tex = t;
    return plane;
  }

  // classic blocky R6 avatar, used when the Default Rig is NOT worn
  function buildClassic(rig, colors) {
    var root = new THREE.Group(), textures = [];
    function mat(id) { return new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(id)) }); }
    var torso = new THREE.Mesh(rbox(2, 2, 1, 0.12), mat(colors.torsoColorId)); torso.position.set(0, 3, 0); root.add(torso);
    var hw = 1.5, hh = 1.3, hdp = 1.3, hy = 4 + hh / 2 + 0.03;
    var head = new THREE.Mesh(rbox(hw, hh, hdp, 0.3), mat(colors.headColorId)); head.position.set(0, hy, 0); root.add(head);
    var face = faceDecal(rig.tex, hw, hh);
    if (face) { face.position.set(face.userData.offx, hy + face.userData.offy, hdp / 2 + 0.01); root.add(face); textures.push(face.userData.tex); }
    function limb(kind, isRight, id, px, py, len) {
      var holder = new THREE.Group(); holder.position.set(px, py, 0);
      var m = new THREE.Mesh(rbox(1, 2, 1, 0.1), mat(id)); m.position.set(0, -len, 0); holder.add(m);
      holder.quaternion.copy(localPose(kind, isRight)); root.add(holder);
    }
    limb('arm', true, colors.rightArmColorId, -1.5, 3.8, 0.8);
    limb('arm', false, colors.leftArmColorId, 1.5, 3.8, 0.8);
    limb('leg', true, colors.rightLegColorId, -0.5, 1.9, 0.9);
    limb('leg', false, colors.leftLegColorId, 0.5, 1.9, 0.9);
    root.rotation.y = Math.PI / 2;                                  // front -> +X, the same as facing = +1
    root.updateMatrixWorld(true);
    var all = new THREE.Box3().setFromObject(root), hb = new THREE.Box3().setFromObject(head);
    return { root: root, textures: textures, head: hb.getCenter(new THREE.Vector3()), headW: hw, body: all.getCenter(new THREE.Vector3()), height: all.max.y - all.min.y };
  }

  function buildAvatar(rig, colors, facing) {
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
      var mat;
      if (kind === 'head') {
        var t = headTexture(rig.tex, hexOf(colors[key]));
        if (t) textures.push(t);
        mat = t ? new THREE.MeshLambertMaterial({ map: t }) : new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(colors[key])) });
      } else mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(colors[key])) });
      var mesh = new THREE.Mesh(geo, mat);
      if (kind === 'arm' || kind === 'leg') {
        var bb = meta[name].box, pv = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y - (kind === 'arm' ? 0.2 : 0), (bb.min.z + bb.max.z) / 2);
        var holder = new THREE.Group(); holder.position.copy(pv); mesh.position.copy(pv).negate(); holder.add(mesh);
        holder.quaternion.copy(worldPose(kind, isRight, facing)); root.add(holder);
      } else root.add(mesh);
    });
    var all = new THREE.Box3(); Object.keys(meta).forEach(function (n) { all.union(meta[n].box); });
    return { root: root, textures: textures, headW: meta.BaconRig6 ? meta.BaconRig6.box.getSize(new THREE.Vector3()).z : 1.17, head: meta.BaconRig6 ? meta.BaconRig6.c.clone() : new THREE.Vector3(),
             body: all.getCenter(new THREE.Vector3()), height: all.max.y - all.min.y };
  }

  function shot(scene, camera) { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); }

  function drawBoth(rig, colors, wearing) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE); renderer.setClearColor(0x000000, 0);
    }
    var useRig = (wearing || []).map(Number).indexOf(RIG_ITEM_ID) >= 0;      // Default Rig worn?
    var facing = useRig ? detectFacing(rig.groups.BaconRig6, rig.tex) : 1;
    var built = useRig ? buildAvatar(rig, colors, facing) : buildClassic(rig, colors), scene = new THREE.Scene();
    scene.add(built.root);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    var sun = new THREE.DirectionalLight(0xffffff, 0.55); scene.add(sun);
    var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

    // full body, slightly turned like the Roblox avatar picture
    var b = built.body, d = built.height * 2.6, yaw = -0.45;
    cam.position.set(b.x + facing * Math.cos(yaw) * d, b.y + built.height * 0.08, b.z + Math.sin(yaw) * d * facing);
    cam.lookAt(b); sun.position.copy(cam.position).add(new THREE.Vector3(0, 6, 0));
    var full = shot(scene, cam);

    // headshot: close-up, head turned a bit to the side like the Roblox headshot
    var h = built.head, hd = (built.headW || 1.17) * 2.8, hy = 0.15;
    cam.position.set(h.x + facing * Math.cos(hy) * hd, h.y + 0.05, h.z + Math.sin(hy) * hd * facing);
    cam.lookAt(h.x, h.y - 0.1, h.z); sun.position.copy(cam.position).add(new THREE.Vector3(0, 4, 0));
    var head = shot(scene, cam);

    built.root.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    built.textures.forEach(function (t) { t.dispose(); });
    return { render: full, headshot: head };
  }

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
      var out = drawBoth(rig, s.bodyColors || {}, s.wearing || []);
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
