const PLAY_SCALE = 0.49;  // size of canvas
const TRAY_RATIO = 0.4;   // size of selection area
const SNAP_DIST = 45;     // how close a piece must be to snap in to place

// starting image location
const IMAGE_ORIGIN_X = 0;
const IMAGE_ORIGIN_Y = 0;

// room backgrounds (one per level)
const ROOMS = {
  room1: "https://i.imgur.com/jutMQqv.png",
  room2: "https://i.imgur.com/u9UFkM1.png",
  room3: "https://i.imgur.com/qMbEzLO.png",
};

const TIME_LIMIT_MS = 2 * 60 * 1000;
const LOSE_SCREEN_MS = 3000;

const LEVELS = [
  {
    name: "Elephant",
    background: ROOMS.room1,
    startPiece: "body", // starting image
    images: {
      body:      "https://i.imgur.com/btcJoGq.png",
      calf:      "https://i.imgur.com/xMp0rbp.png",
      footBack:  "https://i.imgur.com/9BCFdsm.png",
      footFront: "https://i.imgur.com/5CXpSbv.png",
      forearm:   "https://i.imgur.com/RU4HjEW.png",
      head:      "https://i.imgur.com/WIMqJht.png",
      hip:       "https://i.imgur.com/lcNtmHl.png",
      jaw:       "https://i.imgur.com/Kc9ilPZ.png",
      knee:      "https://i.imgur.com/xfMU6IK.png",
      leg:       "https://i.imgur.com/bkYp9U7.png",
      shoulder:  "https://i.imgur.com/cHZ8UUt.png",
      upperArm:  "https://i.imgur.com/PhHZ2oR.png",
    },
  },
  {
    name: "Lion",
    background: ROOMS.room2,
    startPiece: "lionBone3", // starting image
    images: {
      lionBone1:  "https://i.imgur.com/FI5nUsW.png",
      lionBone2:  "https://i.imgur.com/LL8UxvU.png",
      lionBone3:  "https://i.imgur.com/yAAH93Z.png",
      lionBone4:  "https://i.imgur.com/vcwdcyr.png",
      lionBone5:  "https://i.imgur.com/ZLvrEkP.png",
      lionBone6:  "https://i.imgur.com/gUdCrAH.png",
      lionBone7:  "https://i.imgur.com/gwThbcy.png",
      lionBone8:  "https://i.imgur.com/mYnOHxB.png",
      lionBone9:  "https://i.imgur.com/SQABOWj.png",
      lionBone10: "https://i.imgur.com/NYso7MW.png",
      lionBone11: "https://i.imgur.com/Tyt7RP4.png",
      lionBone12: "https://i.imgur.com/f3CNOIG.png",
    },
  },
  {
    name: "Deer",
    background: ROOMS.room3,
    startPiece: "deerBone1",
    images: {
      deerBone1:  "https://i.imgur.com/8QShbRy.png",
      deerBone2:  "https://i.imgur.com/ioFs1lS.png",
      deerBone3:  "https://i.imgur.com/volcaUy.png",
      deerBone4:  "https://i.imgur.com/0ybE3FJ.png",
      deerBone5:  "https://i.imgur.com/Xjdxbs4.png",
      deerBone6:  "https://i.imgur.com/mlke0pY.png",
      deerBone7:  "https://i.imgur.com/Cl43Pnf.png",
      deerBone8:  "https://i.imgur.com/qxwXXw2.png",
      deerBone9:  "https://i.imgur.com/jh91jBc.png",
      deerBone10: "https://i.imgur.com/TldHmMb.png",
      deerBone11: "https://i.imgur.com/aRZmNgn.png",
      deerBone12: "https://i.imgur.com/6SwLSpg.png",
    },
  },
];

let currentLevel = 0;
let levelToken = 0;
let loadedImages = {};
let loadedCount = 0;
let failedNames = [];
let totalImages = 0;

let ready = false;
let bgImg = null;
let bodyPiece = null;
let pieces = [];
let dragged = null;
let dragOffX = 0;
let dragOffY = 0;
let won = false;
let lost = false;
let timerStart = 0;
let loseTime = 0;
let timeLeftMs = TIME_LIMIT_MS;

let assemblyW = 0;   // width of play area
let trayW = 0;       // width of selection area

function setup() {
  createCanvas(600, 400);
  textAlign(CENTER, CENTER);
  loadLevel(0);
}

function loadLevel(index) {
  currentLevel = index;
  levelToken++;
  const token = levelToken;

  ready = false;
  won = false;
  lost = false;
  dragged = null;
  pieces = [];
  bodyPiece = null;
  loadedImages = {};
  loadedCount = 0;
  failedNames = [];

  // each level uses its own room background
  const urls = Object.assign({ background: LEVELS[index].background }, LEVELS[index].images);
  totalImages = Object.keys(urls).length;

  for (const name of Object.keys(urls)) {
    loadImage(
      urls[name],
      (img) => {
        if (token !== levelToken) return;
        loadedImages[name] = img;
        loadedCount++;
        if (loadedCount === totalImages) buildGame();
      },
      () => {
        if (token !== levelToken) return;
        console.error("Failed to load image: " + name);
        failedNames.push(name);
      }
    );
  }
}

function buildGame() {
  const level = LEVELS[currentLevel];
  bgImg = loadedImages.background;


  let maxW = 0;
  let maxH = 0;
  for (const name in loadedImages) {
    if (name === "background") continue;
    maxW = max(maxW, loadedImages[name].width);
    maxH = max(maxH, loadedImages[name].height);
  }
  assemblyW = maxW * PLAY_SCALE;
  trayW = assemblyW * TRAY_RATIO;
  resizeCanvas(assemblyW + trayW, maxH * PLAY_SCALE);

  for (const name in loadedImages) {
    if (name === "background") continue;

    // remove transparent background so that actual bone dimensions are used
    const t = trimToContent(loadedImages[name]);
    const piece = {
      name: name,
      img: t.img,
      w: t.img.width,
      h: t.img.height,
      homeX: (IMAGE_ORIGIN_X + t.offsetX) * PLAY_SCALE,
      homeY: (IMAGE_ORIGIN_Y + t.offsetY) * PLAY_SCALE,
      x: 0,
      y: 0,
      locked: false,
    };

    if (name === level.startPiece) {
      piece.x = piece.homeX;
      piece.y = piece.homeY;
      piece.locked = true;
      bodyPiece = piece;
    } else {
      pieces.push(piece);
    }
  }

  scatterPieces();
  timerStart = millis();
  timeLeftMs = TIME_LIMIT_MS;
  ready = true;
}
function trimToContent(img) {
  img.loadPixels();
  let minX = img.width, minY = img.height, maxX = -1, maxY = -1;

  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const alpha = img.pixels[4 * (y * img.width + x) + 3];
      if (alpha > 10) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return { img: img, offsetX: 0, offsetY: 0 };

  const cropped = img.get(minX, minY, maxX - minX + 1, maxY - minY + 1);
  cropped.loadPixels(); // needed for per-pixel click detection
  return { img: cropped, offsetX: minX, offsetY: minY };
}

// organizes loose fossils on the right
function scatterPieces() {
  won = false;
  const pad = 8;
  for (const p of pieces) {
    p.locked = false;
    const dw = p.w * PLAY_SCALE;
    const dh = p.h * PLAY_SCALE;
    const xMin = assemblyW + pad;
    const xMax = max(xMin, width - dw - pad);
    const yMin = pad;
    const yMax = max(yMin, height - dh - pad);
    p.x = random(xMin, xMax);
    p.y = random(yMin, yMax);
  }
}

function draw() {
  if (!ready) {
    background(34, 30, 28);
    fill(230);
    noStroke();
    textSize(18);
    text("Loading " + LEVELS[currentLevel].name + " fossils... " + loadedCount + " / " + totalImages,
         width / 2, height / 2);
    if (failedNames.length > 0) {
      fill(255, 120, 120);
      textSize(13);
      text("Failed: " + failedNames.join(", "), width / 2, height / 2 + 28);
    }
    return;
  }
  image(bgImg, 0, 0, width, height);
  noStroke();
  fill(0, 0, 0, 70);
  rect(assemblyW, 0, trayW, height);

  image(bodyPiece.img, bodyPiece.x, bodyPiece.y,
        bodyPiece.w * PLAY_SCALE, bodyPiece.h * PLAY_SCALE);
  for (const p of pieces) {
    image(p.img, p.x, p.y, p.w * PLAY_SCALE, p.h * PLAY_SCALE);
  }

  // timer system
  if (!won && !lost) {
    timeLeftMs = TIME_LIMIT_MS - (millis() - timerStart);
    if (timeLeftMs <= 0) {
      timeLeftMs = 0;
      lost = true;
      loseTime = millis();
      dragged = null;
    }
  }
  const secs = ceil(timeLeftMs / 1000);
  const timerText = floor(secs / 60) + ":" + nf(secs % 60, 2);

  // progression for level
  const placed = pieces.filter((p) => p.locked).length;
  const label = LEVELS[currentLevel].name + " (" + (currentLevel + 1) + "/" + LEVELS.length + ")   " +
                "Placed: " + placed + " / " + pieces.length;
  textAlign(LEFT, TOP);
  textSize(14);
  fill(0, 0, 0, 160);
  text(label, 13, 11);
  fill(255);
  text(label, 12, 10);

  textAlign(RIGHT, TOP);
  textSize(20);
  fill(0, 0, 0, 160);
  text(timerText, width - 11, 11);
  fill(timeLeftMs <= 15000 ? color(255, 110, 110) : color(255));
  text(timerText, width - 12, 10);
  textAlign(CENTER, CENTER);

  if (lost) {
    fill(0, 0, 0, 190);
    rect(0, height / 2 - 50, width, 100);
    fill(255, 110, 110);
    textSize(32);
    text("You lose!", width / 2, height / 2 - 12);
    fill(255);
    textSize(15);
    text("Time's up. Restarting from the beginning...", width / 2, height / 2 + 24);
    if (millis() - loseTime > LOSE_SCREEN_MS) loadLevel(0);
    return;
  }

  if (won) {
    const isLast = currentLevel === LEVELS.length - 1;
    fill(0, 0, 0, 170);
    rect(0, height / 2 - 50, width, 100);
    fill(255, 230, 120);
    textSize(30);
    text(isLast ? "All fossils complete!" : LEVELS[currentLevel].name + " complete!", width / 2, height / 2 - 12);
    fill(255);
    textSize(15);
    text(isLast ? "Click to play again from the start"
                : "Click to continue to the " + LEVELS[currentLevel + 1].name,
         width / 2, height / 2 + 24);
  }
}

// checks pixel color for hit
function hitTest(p, mx, my) {
  const lx = floor((mx - p.x) / PLAY_SCALE);
  const ly = floor((my - p.y) / PLAY_SCALE);
  if (lx < 0 || ly < 0 || lx >= p.w || ly >= p.h) return false;
  return p.img.pixels[4 * (ly * p.w + lx) + 3] > 10;
}

function mousePressed() {
  if (!ready || lost) return;

  if (won) {
    loadLevel((currentLevel + 1) % LEVELS.length);
    return;
  }

  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (p.locked) continue;
    if (hitTest(p, mouseX, mouseY)) {
      dragged = p;
      dragOffX = mouseX - p.x;
      dragOffY = mouseY - p.y;
      pieces.splice(i, 1);
      pieces.push(p);
      break;
    }
  }
}

function mouseDragged() {
  if (dragged) {
    dragged.x = mouseX - dragOffX;
    dragged.y = mouseY - dragOffY;
  }
}

function mouseReleased() {
  if (!dragged) return;
  if (lost) {
    dragged = null;
    return;
  }

  if (dist(dragged.x, dragged.y, dragged.homeX, dragged.homeY) <= SNAP_DIST) {
    dragged.x = dragged.homeX;
    dragged.y = dragged.homeY;
    dragged.locked = true;

    pieces.splice(pieces.indexOf(dragged), 1);
    pieces.unshift(dragged);
  }
  dragged = null;

  won = pieces.every((p) => p.locked);
}