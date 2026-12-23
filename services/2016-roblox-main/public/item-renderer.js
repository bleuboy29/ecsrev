// services/2016-roblox-main/public/item-renderer.js
// Draws ONE catalog item (hat, face, gear...) from an .obj (+ texture) into a 420x420 PNG, like the Roblox catalog:
// the item alone, 3/4 view from the front, bright and even light (the front side is lit, not dark).
// Usage:  const png = await window.ItemRenderer.render({ objText, textureUrl, front: '-z' });   // data:image/png;base64,...
(function () {
  var THREE_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
  var SIZE = 420;

  function loadThree() {
    if (window.THREE) return Promise.resolve(window.THREE);
    return new Promise(function (ok, bad) {
      var s = document.createElement('script');
      s.src = THREE_URL; s.onload = function () { ok(window.THREE); }; s.onerror = function () { bad(new Error('Cannot load Three.js')); };
      document.head.appendChild(s);
    });
  }

  function loadImage(url) {
    return new Promise(function (ok) {
      if (!url) return ok(null);
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { ok(null); };     // no texture -> plain light grey, nothing breaks
      im.src = url;
    });
  }

  // all groups of the .obj are merged into one list of triangles
  function parseObj(text) {
    var V = [], N = [], T = [], pos = [], nor = [], uv = [], hasN = true;
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim();
      if (l.charAt(0) === 'v' && l.charAt(1) === ' ') { var a = l.split(/\s+/); V.push([+a[1], +a[2], +a[3]]); }
      else if (l.indexOf('vn ') === 0) { var b = l.split(/\s+/); N.push([+b[1], +b[2], +b[3]]); }
      else if (l.indexOf('vt ') === 0) { var c = l.split(/\s+/); T.push([+c[1], +c[2]]); }
      else if (l.indexOf('f ') === 0) {
        var t = l.split(/\s+/).slice(1).map(function (x) {
          var p = x.split('/'), vi = parseInt(p[0], 10), ti = p[1] ? parseInt(p[1], 10) : 0, ni = p[2] ? parseInt(p[2], 10) : 0;
          return { v: V[vi < 0 ? V.length + vi : vi - 1], t: ti ? T[ti < 0 ? T.length + ti : ti - 1] : null, n: ni ? N[ni < 0 ? N.length + ni : ni - 1] : null };
        });
        for (var k = 1; k < t.length - 1; k++) {
          [t[0], t[k], t[k + 1]].forEach(function (q) {
            if (!q.v) return;
            pos.push(q.v[0], q.v[1], q.v[2]);
            if (q.n) nor.push(q.n[0], q.n[1], q.n[2]); else hasN = false;
            var u = q.t || [0, 0]; uv.push(u[0], u[1]);
          });
        }
      }
    }
    if (!pos.length) throw new Error('The .obj file has no triangles');
    return { pos: pos, nor: hasN ? nor : null, uv: uv };
  }

  // which way the front of the model points  ->  unit vector
  function frontVector(THREE, front) {
    var f = String(front || '-z').toLowerCase().replace(/\s/g, '');
    var map = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+z': [0, 0, 1], '-z': [0, 0, -1], 'x': [1, 0, 0], 'z': [0, 0, 1] };
    var v = map[f] || map['-z'];
    return new THREE.Vector3(v[0], v[1], v[2]);
  }

  var renderer = null;

  async function render(opts) {
    var THREE = await loadThree();
    var m = parseObj(opts.objText);
    var img = await loadImage(opts.textureUrl);

    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
    if (m.nor) geo.setAttribute('normal', new THREE.Float32BufferAttribute(m.nor, 3)); else geo.computeVertexNormals();

    var tex = null;
    if (img) { tex = new THREE.Texture(img); tex.needsUpdate = true; }
    var mat = new THREE.MeshLambertMaterial(tex ? { map: tex, side: THREE.DoubleSide } : { color: 0xe6e6e6, side: THREE.DoubleSide });
    var mesh = new THREE.Mesh(geo, mat);

    // put the item in the middle of the picture
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    var center = geo.boundingBox.getCenter(new THREE.Vector3());
    mesh.position.sub(center);
    var radius = geo.boundingSphere.radius || 1;

    var scene = new THREE.Scene();
    scene.add(mesh);

    // BRIGHT, even light. Ambient is strong, and the main light sits at the camera, so the FRONT is never dark.
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    scene.add(new THREE.HemisphereLight(0xffffff, 0xdddddd, 0.35));
    var key = new THREE.DirectionalLight(0xffffff, 0.55); scene.add(key);       // from the camera, slightly above
    var fill = new THREE.DirectionalLight(0xffffff, 0.25); scene.add(fill);     // soft fill from the other side

    // 3/4 view from the front, a little from above (like the Roblox catalog)
    var fov = 30, cam = new THREE.PerspectiveCamera(fov, 1, 0.01, 1000);
    var dist = radius / Math.sin(THREE.MathUtils.degToRad(fov / 2)) * 1.08;
    var dir = frontVector(THREE, opts.front);
    var yaw = (opts.yaw === undefined ? 0.6 : opts.yaw), pitch = (opts.pitch === undefined ? 0.22 : opts.pitch);
    dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);                          // turn to the side
    var side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize();
    dir.applyAxisAngle(side, -pitch).normalize();                                 // look slightly from above
    cam.position.copy(dir.clone().multiplyScalar(dist));
    cam.lookAt(0, 0, 0);
    key.position.copy(cam.position).add(new THREE.Vector3(0, radius * 0.6, 0));
    fill.position.copy(cam.position).multiply(new THREE.Vector3(-1, 0.4, -1));

    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE); renderer.setClearColor(0xffffff, 0);   // transparent, the card is white
    }
    renderer.render(scene, cam);
    var png = renderer.domElement.toDataURL('image/png');

    geo.dispose(); mat.dispose(); if (tex) tex.dispose();
    return png;
  }

  window.ItemRenderer = { render: render };
})();
