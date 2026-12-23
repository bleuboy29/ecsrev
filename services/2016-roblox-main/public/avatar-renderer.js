// services/2016-roblox-main/public/avatar-renderer.js
// Browser avatar renderer. Draws the player from /RIg.obj with their body colours (Three.js),
// then uploads two PNGs (full body + headshot) to /api/avatar-render. Runs only when the avatar is "stale".
(function () {
  if (window.__avatarRenderer) return;
  window.__avatarRenderer = true;

  // ---- settings you may need to tweak ----
  var FACING_X = 1;          // +1: the rig's front looks towards +X. If the avatar is shown from behind, set to -1
  var SIZE = 420;            // output size in px
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var RIG_URL = '/RIg.obj';
  // OBJ group -> which body part it is. side: legs/arms are split left/right by position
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

  // ---- tiny OBJ parser: returns { groupName: {pos:[], nor:[]} } as flat triangle lists ----
  function parseObj(text) {
    var V = [], N = [], groups = {}, cur = null;
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (l.charAt(0) === 'v' && l.charAt(1) === ' ') { var a = l.split(/\s+/); V.push([+a[1], +a[2], +a[3]]); }
      else if (l.indexOf('vn ') === 0) { var b = l.split(/\s+/); N.push([+b[1], +b[2], +b[3]]); }
      else if (l.indexOf('g ') === 0 || l.indexOf('o ') === 0) { var name = l.slice(2).trim(); cur = groups[name] = groups[name] || { pos: [], nor: [] }; }
      else if (l.indexOf('f ') === 0 && cur) {
        var t = l.split(/\s+/).slice(1).map(function (x) {
          var p = x.split('/'), vi = parseInt(p[0], 10), ni = p[2] ? parseInt(p[2], 10) : 0;
          return { v: V[vi < 0 ? V.length + vi : vi - 1], n: ni ? N[ni < 0 ? N.length + ni : ni - 1] : null };
        });
        for (var k = 1; k < t.length - 1; k++) {
          [t[0], t[k], t[k + 1]].forEach(function (q) {
            if (!q.v) return;
            cur.pos.push(q.v[0], q.v[1], q.v[2]);
            var n = q.n || [0, 1, 0]; cur.nor.push(n[0], n[1], n[2]);
          });
        }
      }
    }
    return groups;
  }

  function loadRig() {
    if (!rigPromise) rigPromise = fetch(RIG_URL).then(function (r) { if (!r.ok) throw new Error('rig ' + r.status); return r.text(); }).then(parseObj);
    return rigPromise;
  }

  function buildAvatar(groups, colors) {
    var root = new THREE.Group();
    var info = {};
    // centre of every part (used to decide left/right and where the head is)
    var meta = {};
    Object.keys(PARTS).forEach(function (name) {
      var g = groups[name]; if (!g || !g.pos.length) return;       // missing part is simply skipped
      var box = new THREE.Box3();
      for (var i = 0; i < g.pos.length; i += 3) box.expandByPoint(new THREE.Vector3(g.pos[i], g.pos[i + 1], g.pos[i + 2]));
      meta[name] = { box: box, c: box.getCenter(new THREE.Vector3()) };
    });
    var torsoZ = meta.BaconRig5 ? meta.BaconRig5.c.z : 0;
    // character's right-hand side along Z: facing +X means right is +Z
    var rightSign = FACING_X;
    Object.keys(meta).forEach(function (name) {
      var kind = PARTS[name], key;
      var isRight = (meta[name].c.z - torsoZ) * rightSign > 0;
      if (kind === 'leg') key = isRight ? 'rightLegColorId' : 'leftLegColorId';
      else if (kind === 'arm') key = isRight ? 'rightArmColorId' : 'leftArmColorId';
      else if (kind === 'torso') key = 'torsoColorId';
      else key = 'headColorId';
      var g = groups[name], geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3));
      var mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: new THREE.Color(hexOf(colors[key])) }));
      root.add(mesh);
    });
    info.head = meta.BaconRig6 ? meta.BaconRig6.c.clone() : new THREE.Vector3();
    var all = new THREE.Box3(); Object.keys(meta).forEach(function (n) { all.union(meta[n].box); });
    info.body = all.getCenter(new THREE.Vector3());
    info.height = all.max.y - all.min.y;
    return { root: root, info: info };
  }

  function shot(scene, camera) {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  function drawBoth(groups, colors) {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE); renderer.setClearColor(0x000000, 0);
    }
    var built = buildAvatar(groups, colors), scene = new THREE.Scene();
    scene.add(built.root);
    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    var sun = new THREE.DirectionalLight(0xffffff, 0.55); scene.add(sun);
    var cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

    // full body: slightly turned, like the Roblox avatar picture
    var b = built.info.body, d = built.info.height * 2.4, yaw = -0.45;
    cam.position.set(b.x + FACING_X * Math.cos(yaw) * d, b.y + built.info.height * 0.08, b.z + Math.sin(yaw) * d * FACING_X);
    cam.lookAt(b); sun.position.copy(cam.position).add(new THREE.Vector3(0, 6, 0));
    var full = shot(scene, cam);

    // headshot: straight at the head
    var h = built.info.head;
    cam.position.set(h.x + FACING_X * 5.6, h.y + 0.1, h.z);
    cam.lookAt(h.x, h.y - 0.05, h.z); sun.position.copy(cam.position).add(new THREE.Vector3(0, 4, 0));
    var head = shot(scene, cam);

    built.root.traverse(function (o) { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
    return { render: full, headshot: head };
  }

  async function tick() {
    if (busy || document.hidden) return;
    busy = true;
    try {
      var r = await fetch('/api/avatar-render', { credentials: 'same-origin' });
      if (!r.ok) return;                                   // not logged in -> nothing to do
      var s = await r.json();
      if (!s.stale) return;
      THREE = await loadThree();
      var groups = await loadRig();
      var out = drawBoth(groups, s.bodyColors || {});
      await fetch('/api/avatar-render', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: s.version, render: out.render, headshot: out.headshot }),
      });
    } catch (e) { console.warn('avatar renderer:', e); }
    finally { busy = false; }
  }

  tick();
  setInterval(tick, 5000);      // after "Save Changes" on the Character page the new picture is drawn within a few seconds
})();
