(() => {
  "use strict";

  const canvas = document.querySelector("#world");
  const ctx = canvas.getContext("2d");
  const mini = document.querySelector("#minimap");
  const mctx = mini.getContext("2d");
  const speedLabel = document.querySelector("#speed");
  const speedFill = document.querySelector("#speed-fill");
  const placeLabel = document.querySelector("#place");
  const world = { width: 4600, height: 3400 };
  const player = { x: 2210, y: 1705, angle: -Math.PI / 2, speed: 0 };
  const controls = { gas: false, brake: false, left: false, right: false };
  const trees = [];
  let viewWidth = 0;
  let viewHeight = 0;
  let lastTime = 0;
  let roadTime = 0;

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  for (let seed = 0; seed < 180; seed += 1) {
    const x = (seed * 7919) % world.width;
    const y = (seed * 3571 + 413) % world.height;
    if (x < 1050 || x > 3300 || y < 800 || y > 2350) {
      trees.push({ x, y, size: 5 + (seed % 7), shade: seed % 3 });
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewWidth = window.innerWidth;
    viewHeight = window.innerHeight;
    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function keyControl(event, pressed) {
    const key = event.key.toLowerCase();
    const mapped = {
      w: "gas", arrowup: "gas",
      s: "brake", arrowdown: "brake",
      a: "left", arrowleft: "left",
      d: "right", arrowright: "right"
    }[key];
    if (!mapped) return;
    event.preventDefault();
    controls[mapped] = pressed;
  }

  window.addEventListener("keydown", (event) => keyControl(event, true));
  window.addEventListener("keyup", (event) => keyControl(event, false));
  window.addEventListener("blur", () => {
    for (const key of Object.keys(controls)) controls[key] = false;
  });
  window.addEventListener("resize", resize);

  for (const button of document.querySelectorAll("[data-control]")) {
    const control = button.dataset.control;
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      controls[control] = true;
    });
    const release = () => { controls[control] = false; };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  }

  function update(dt) {
    const accelerating = controls.gas;
    const braking = controls.brake;
    const left = controls.left;
    const right = controls.right;

    if (accelerating) player.speed += 260 * dt;
    else player.speed *= Math.pow(0.984, dt * 60);
    if (braking) player.speed -= 390 * dt;
    player.speed = clamp(player.speed, -95, 250);

    const turn = Number(right) - Number(left);
    const direction = player.speed < -2 ? -1 : 1;
    const steeringStrength = 1.35 * clamp(Math.abs(player.speed) / 70, .2, 1);
    player.angle += turn * steeringStrength * direction * dt;
    player.x += Math.cos(player.angle) * player.speed * dt;
    player.y += Math.sin(player.angle) * player.speed * dt;
    player.x = clamp(player.x, 70, world.width - 70);
    player.y = clamp(player.y, 70, world.height - 70);
    roadTime += dt * Math.abs(player.speed) * .013;

    const speed = Math.round(Math.abs(player.speed) * .36);
    speedLabel.textContent = String(speed);
    speedFill.style.width = `${Math.min(speed / 90, 1) * 100}%`;
    placeLabel.textContent = player.x < 1300 ? "Кант" : player.x > 3200 ? "Токмок" : "Бишкек";
  }

  function drawBackground(cameraX, cameraY) {
    ctx.fillStyle = "#738464";
    ctx.fillRect(0, 0, world.width, world.height);

    ctx.fillStyle = "#879377";
    ctx.fillRect(0, 300, world.width, 420);
    ctx.fillStyle = "#a19a77";
    ctx.fillRect(0, 318, world.width, 5);
    ctx.fillRect(0, 696, world.width, 5);

    ctx.fillStyle = "#809276";
    ctx.fillRect(1100, 770, 2250, 1530);

    drawRoad(0, 1705, world.width, 1705, 48, true);
    drawRoad(2290, 0, 2290, world.height, 38, true);
    drawRoad(780, 1705, 1230, 1250, 32, true);
    drawRoad(2290, 1705, 3570, 1440, 34, true);
    drawRoad(2290, 1705, 3630, 2050, 32, true);

    for (let x = 1190; x <= 3280; x += 190) drawRoad(x, 875, x, 2180, 17, false);
    for (let y = 910; y <= 2160; y += 150) drawRoad(1190, y, 3280, y, 17, false);

    drawCityBlocks(cameraX, cameraY);
    drawTrees(cameraX, cameraY);
    drawLandmarks();
  }

  function drawRoad(x1, y1, x2, y2, width, highway) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.strokeStyle = highway ? "#d2c7a6" : "#c2b99e";
    ctx.lineWidth = width + (highway ? 10 : 6);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.strokeStyle = highway ? "#454b49" : "#555b58";
    ctx.lineWidth = width;
    ctx.stroke();
    ctx.setLineDash(highway ? [24, 22] : [12, 16]);
    ctx.lineWidth = highway ? 2 : 1.3;
    ctx.strokeStyle = highway ? "#d2c99e" : "#a8a38e";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawCityBlocks(cameraX, cameraY) {
    const left = Math.max(1190, Math.floor((cameraX - 100) / 95) * 95);
    const right = Math.min(3280, cameraX + viewWidth + 100);
    const top = Math.max(875, Math.floor((cameraY - 100) / 82) * 82);
    const bottom = Math.min(2180, cameraY + viewHeight + 100);
    const colors = ["#c2b89e", "#d0c6aa", "#aaa994", "#b8b39e", "#d6cdb4"];
    for (let x = left; x < right; x += 95) {
      for (let y = top; y < bottom; y += 82) {
        const hash = (x * 17 + y * 31) % 13;
        if (hash < 3) continue;
        const insetX = 12 + hash % 9;
        const insetY = 10 + hash % 8;
        ctx.fillStyle = "rgba(33, 40, 35, .2)";
        ctx.fillRect(x + insetX + 4, y + insetY + 5, 50, 39);
        ctx.fillStyle = colors[hash % colors.length];
        ctx.fillRect(x + insetX, y + insetY, 50, 39);
        ctx.fillStyle = "rgba(255, 244, 208, .28)";
        ctx.fillRect(x + insetX + 4, y + insetY + 4, 9, 7);
        ctx.fillRect(x + insetX + 20, y + insetY + 4, 9, 7);
        ctx.fillStyle = "#8b8978";
        ctx.fillRect(x + insetX + 34, y + insetY + 24, 10, 15);
      }
    }
  }

  function drawTrees(cameraX, cameraY) {
    for (const tree of trees) {
      if (tree.x < cameraX - 30 || tree.x > cameraX + viewWidth + 30 ||
          tree.y < cameraY - 30 || tree.y > cameraY + viewHeight + 30) continue;
      ctx.fillStyle = "rgba(36, 48, 34, .22)";
      ctx.beginPath();
      ctx.arc(tree.x + 3, tree.y + 4, tree.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ["#425f43", "#55764c", "#64804e"][tree.shade];
      ctx.beginPath();
      ctx.arc(tree.x, tree.y, tree.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(194, 215, 143, .25)";
      ctx.beginPath();
      ctx.arc(tree.x - 2, tree.y - 2, tree.size * .42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function label(text, x, y, size, color = "#f4eedc") {
    ctx.save();
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.shadowColor = "rgba(20, 28, 23, .65)";
    ctx.shadowBlur = 7;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function drawLandmarks() {
    label("БИШКЕК", 2285, 1180, 26);
    label("КАНТ", 1190, 1640, 17);
    label("ТОКМОК", 3580, 1400, 17);
    label("ЧУЙСКАЯ ДОЛИНА", 750, 520, 17, "#e4deb9");
    label("К БАЛЫКЧЫ", 3760, 2000, 12, "#dce6c8");
    drawPin(2660, 1430);
    drawPin(1720, 1980);
  }

  function drawPin(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "rgba(183, 243, 107, .2)";
    ctx.beginPath();
    ctx.arc(0, 0, 22 + Math.sin(roadTime) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b7f36b";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCar() {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.fillStyle = "rgba(20, 28, 23, .38)";
    ctx.beginPath();
    ctx.ellipse(2, 5, 21, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#202422";
    ctx.fillRect(-12, -14, 8, 5);
    ctx.fillRect(5, -14, 8, 5);
    ctx.fillRect(-12, 9, 8, 5);
    ctx.fillRect(5, 9, 8, 5);

    ctx.fillStyle = "#d9e3db";
    ctx.beginPath();
    ctx.roundRect(-20, -10, 40, 20, 6);
    ctx.fill();
    ctx.fillStyle = "#7c9b8a";
    ctx.beginPath();
    ctx.roundRect(-7, -7, 14, 14, 3);
    ctx.fill();
    ctx.fillStyle = "#e9c866";
    ctx.fillRect(16, -7, 3, 4);
    ctx.fillRect(16, 3, 3, 4);
    ctx.fillStyle = "#d95d4e";
    ctx.fillRect(-19, -7, 3, 4);
    ctx.fillRect(-19, 3, 3, 4);
    ctx.restore();
  }

  function drawMinimap() {
    const w = mini.width;
    const h = mini.height;
    mctx.clearRect(0, 0, w, h);
    mctx.fillStyle = "#607354";
    mctx.fillRect(0, 0, w, h);
    mctx.fillStyle = "#91876e";
    mctx.fillRect(0, 10, w, 13);
    mctx.fillStyle = "#404844";
    mctx.fillRect(0, 59, w, 3);
    mctx.fillRect(75, 0, 3, h);
    mctx.fillRect(22, 59, 38, 22);
    mctx.fillRect(77, 60, 67, 25);
    mctx.fillStyle = "#b7f36b";
    mctx.beginPath();
    mctx.arc(player.x / world.width * w, player.y / world.height * h, 3, 0, Math.PI * 2);
    mctx.fill();
    mctx.strokeStyle = "rgba(255,255,255,.7)";
    mctx.lineWidth = 1;
    mctx.stroke();
    mctx.fillStyle = "rgba(255,255,255,.75)";
    mctx.font = "7px monospace";
    mctx.fillText("ЧУЙ", 8, 103);
  }

  function frame(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000 || 0, .04);
    lastTime = timestamp;
    update(dt);

    const cameraX = clamp(player.x - viewWidth / 2, 0, world.width - viewWidth);
    const cameraY = clamp(player.y - viewHeight / 2, 0, world.height - viewHeight);
    ctx.setTransform(window.devicePixelRatio > 1 ? Math.min(window.devicePixelRatio, 2) : 1, 0, 0,
      window.devicePixelRatio > 1 ? Math.min(window.devicePixelRatio, 2) : 1, 0, 0);
    ctx.save();
    ctx.translate(-cameraX, -cameraY);
    drawBackground(cameraX, cameraY);
    drawCar();
    ctx.restore();
    drawMinimap();
    requestAnimationFrame(frame);
  }

  resize();
  requestAnimationFrame(frame);
})();
