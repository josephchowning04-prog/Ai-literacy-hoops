const byId = id => document.getElementById(id);
const court = byId("court");
const ctx = court.getContext("2d");
const score = byId("score");
const balls = byId("balls");
const quiz = byId("quiz");
const results = byId("results");
const shoot = byId("shoot");
const start = byId("start");
const two = byId("two");
const three = byId("three");
const status = byId("status");
const answers = byId("answers");
const feedback = byId("feedback");
const continueButton = byId("continue");

const center = 400;
const rimY = 96;
const foulY = 250;
const arcRadius = 294;
const spots = {
  2: { y: foulY, speed: 1.9 },
  3: { y: rimY + arcRadius, speed: 3.1 }
};
const aimLimit = .048;
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

let points, remaining, attempts, correctAnswers, shotsUntilQuiz, deck;
let spot, phase, angle, lastFrame, flight, state, warmup;

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resetQuizTimer() {
  shotsUntilQuiz = randomInt(2, Math.max(2, Math.min(4, remaining)));
}

function updateStats() {
  score.textContent = warmup ? "?" : points;
  balls.textContent = warmup ? "?" : remaining;
}

function setState(nextState) {
  state = nextState;
  const enabled = state === "aim";
  shoot.disabled = two.disabled = three.disabled = !enabled;
}

function selectSpot(value) {
  spot = value;
  two.setAttribute("aria-pressed", value === 2);
  three.setAttribute("aria-pressed", value === 3);
}

function reset(practice = false) {
  warmup = practice;
  start.hidden = !warmup;
  points = attempts = correctAnswers = 0;
  remaining = 5;
  deck = shuffle(questions);
  phase = -Math.PI / 2;
  angle = -.48;
  flight = null;
  selectSpot(2);
  if (!warmup) resetQuizTimer();
  updateStats();
  setState("aim");
  status.textContent = warmup
    ? "Warm up with unlimited shots. Select Start game when you?re ready."
    : "Pick a spot and line up your shot.";
}

function line(color, width, points) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.stroke();
}

function ellipse(x, y, rx, ry, color, fill = true, width = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
  if (fill) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

const hoopHeight = 107;

function project(x, depth, height = 0) {
  const scale = .5 + depth / 760;
  return [center + (x - center) * scale, 138 + depth * scale * .65 - height * scale];
}

function floorLine(color, width, points) {
  line(color, width, points.map(point => project(...point)));
}

function floorFill(color, points) {
  const projected = points.map(point => project(...point));
  ctx.beginPath();
  ctx.moveTo(...projected[0]);
  for (const point of projected.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawCourt() {
  const wall = ctx.createLinearGradient(0, 0, 0, 200);
  wall.addColorStop(0, "#182936");
  wall.addColorStop(1, "#526875");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 800, 460);
  for (let y = 14; y < 100; y += 14) {
    line("#111e2b59", 1, [[0, y], [800, y]]);
    for (let x = y % 28 === 0 ? 0 : 29; x < 800; x += 58) {
      line("#111e2b59", 1, [[x, y - 14], [x, y]]);
    }
  }
  for (let x = 0; x < 800; x += 80) {
    ctx.fillStyle = x % 160 === 0 ? "#203847" : "#243e4e";
    ctx.fillRect(x + 2, 98, 76, 62);
    line("#8494a13d", 1, [[x + 3, 151], [x + 3, 99], [x + 77, 99]]);
    line("#101e2b", 2, [[x + 77, 99], [x + 77, 152]]);
  }
  ctx.fillStyle = "#252f35";
  ctx.fillRect(0, 151, 800, 309);

  const baseline = 38;
  const foreground = 480;
  const boundary = "#fff0cd";
  for (let x = 48; x < 752; x += 16) {
    floorFill(x % 5 < 2 ? "#c78d57" : "#b97e4a", [
      [x, baseline], [x + 16, baseline], [x + 16, foreground], [x, foreground]
    ]);
    for (let y = baseline + 11 + x % 31; y < foreground - 24; y += 37) {
      floorLine("#f7cc902f", 1, [[x + 5, y], [x + 5, y + 21]]);
      floorLine("#75451e29", 1, [[x + 10, y + 7], [x + 10, y + 24]]);
    }
    for (let y = 55 + (x % 77); y < foreground; y += 102) {
      floorLine("#a16b42", 1, [[x, y], [x + 16, y]]);
    }
  }

  const varnish = ctx.createLinearGradient(0, 154, 0, 460);
  varnish.addColorStop(0, "#2f1c1430");
  varnish.addColorStop(.45, "#ffe6b628");
  varnish.addColorStop(1, "#ffe6b600");
  floorFill(varnish, [[48, baseline], [752, baseline], [752, foreground], [48, foreground]]);

  const lane = [[315, baseline], [315, foulY], [485, foulY], [485, baseline]];
  floorFill("#9e5940", lane);
  floorLine(boundary, 2.5, lane);
  for (const depth of [132, 164, 196]) {
    floorLine(boundary, 2, [[302, depth], [315, depth]]);
    floorLine(boundary, 2, [[485, depth], [498, depth]]);
  }
  floorLine(boundary, 2.5, [[48, foreground], [48, baseline], [752, baseline], [752, foreground]]);
  const foulCircle = [];
  const threeArc = [[center + arcRadius, baseline]];
  for (let i = 0; i <= 48; i++) {
    const theta = Math.PI * i / 48;
    foulCircle.push([center + 85 * Math.cos(theta), foulY + 63 * Math.sin(theta)]);
    threeArc.push([center + arcRadius * Math.cos(theta), rimY + arcRadius * Math.sin(theta)]);
  }
  threeArc.push([center - arcRadius, baseline]);
  floorLine(boundary, 2.5, foulCircle);
  floorLine(boundary, 2.5, threeArc);

  const [rimX, rimScreenY] = project(center, rimY, hoopHeight);
  const [, postY] = project(center, baseline);
  ctx.fillStyle = "#182c3b";
  ctx.fillRect(rimX - 9, rimScreenY - 30, 18, postY - rimScreenY + 30);
  const glass = ctx.createLinearGradient(rimX - 60, rimScreenY - 55, rimX + 60, rimScreenY + 7);
  glass.addColorStop(0, "#a9c7d6b8");
  glass.addColorStop(.45, "#6d98ad6e");
  glass.addColorStop(1, "#b6d3de92");
  ctx.fillStyle = glass;
  ctx.fillRect(rimX - 60, rimScreenY - 55, 120, 62);
  ctx.strokeStyle = "#eef6f3";
  ctx.lineWidth = 3;
  ctx.strokeRect(rimX - 60, rimScreenY - 55, 120, 62);
  ctx.strokeRect(rimX - 20, rimScreenY - 31, 40, 28);
  for (const offset of [-16, -8, 0, 8, 16]) {
    line("#fff0cd", 1.3, [[rimX + offset, rimScreenY + 3], [rimX + offset * .48 + 3.5, rimScreenY + 24]]);
    line("#fff0cdbb", 1.1, [[rimX + offset, rimScreenY + 3], [rimX + offset * .48 - 3.5, rimScreenY + 24]]);
  }
  ellipse(rimX, rimScreenY + 24, 9.5, 3, "#fff0cd", false);
  ellipse(rimX, rimScreenY, 18, 5, "#ff7745", false, 4);

  for (const value of [2, 3]) {
    const [x, y] = project(center, spots[value].y);
    ellipse(x, y, 15, 9, value === spot ? "#163545" : "#6b452e");
    ellipse(x, y, 15, 9, "#fff0cd", false);
    ctx.font = "bold 12px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff0cd";
    ctx.fillText(String(value), x, y);
  }
}

function trajectory(depth, targetX, progress) {
  const x = center + (targetX - center) * progress;
  const floorDepth = depth + (rimY - depth) * progress;
  const arc = Math.sin(Math.PI * progress);
  const height = 18 + (hoopHeight - 18) * progress + (66 + depth * .18) * arc;
  return project(x + 17 * arc, floorDepth, height);
}

function drawArrow() {
  const depth = spots[spot].y;
  const targetX = center + Math.sin(angle) * (depth - rimY);
  const color = Math.abs(angle) <= aimLimit ? "#9ff2ce" : "#ffed99";
  const points = [];
  for (let i = 0; i <= 32; i++) points.push(trajectory(depth, targetX, i / 32));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  line("#142a36", 11, points);
  line(color, 5, points);
  const [tipX, tipY] = points[32];
  const [prevX, prevY] = points[31];
  ctx.save();
  ctx.translate(tipX, tipY);
  ctx.rotate(Math.atan2(tipY - prevY, tipX - prevX));
  line("#142a36", 10, [[-16, -8], [0, 0], [-16, 8]]);
  line(color, 5, [[-16, -8], [0, 0], [-16, 8]]);
  ctx.restore();
}

function drawBall(progress) {
  const [x, y] = trajectory(flight.y, flight.targetX, progress);
  const radius = 12 - 5 * progress;
  ellipse(x, y, radius, radius, "#f88731");
  ellipse(x, y, radius, radius, "#50291c", false);
  line("#50291c", 1.5, [[x - radius, y], [x + radius, y]]);
  ellipse(x, y, radius * .42, radius, "#50291c", false, 1);
}

function frame(now) {
  const elapsed = lastFrame === undefined ? 0 : Math.min(now - lastFrame, 50);
  lastFrame = now;
  if (state === "aim") {
    phase = (phase + elapsed / 1000 * spots[spot].speed) % (2 * Math.PI);
    angle = .48 * Math.sin(phase);
  }
  drawCourt();
  if (state === "aim") drawArrow();
  if (state === "flight") {
    const progress = Math.min(1, (now - flight.start) / 470);
    drawBall(progress);
    if (progress === 1) finishShot();
  }
  requestAnimationFrame(frame);
}

function takeShot() {
  if (state !== "aim") return;
  const y = spots[spot].y;
  const made = Math.abs(angle) <= aimLimit;
  flight = {
    y, made, start: performance.now(),
    targetX: made ? center : center + Math.sign(angle) * Math.max(27, Math.abs(Math.sin(angle) * (y - rimY)))
  };
  if (!warmup) {
    remaining--;
    attempts++;
    shotsUntilQuiz--;
    updateStats();
  }
  setState("flight");
  status.textContent = "Shot in the air…";
}

function finishShot() {
  if (warmup) {
    setState("aim");
    status.textContent = flight.made ? "Practice basket!" : "Practice shot missed. Shoot again whenever you?re ready.";
    return;
  }
  if (flight.made) points += spot;
  updateStats();
  status.textContent = flight.made ? "Basket! +" + spot + " points." : "Missed. That shot used one ball.";
  if (shotsUntilQuiz === 0) openQuiz();
  else if (remaining === 0) endGame();
  else setState("aim");
}

function openQuiz() {
  setState("quiz");
  if (deck.length === 0) deck = shuffle(questions);
  const [topic, question, correct, ...rest] = deck.pop();
  const explanation = rest.pop();
  const choices = shuffle([correct, ...rest]);
  byId("topic").textContent = topic;
  byId("question").textContent = question;
  feedback.hidden = continueButton.hidden = true;
  answers.replaceChildren();
  for (const choice of choices) {
    const button = document.createElement("button");
    button.textContent = choice;
    button.addEventListener("click", () => {
      const isCorrect = choice === correct;
      const bonus = isCorrect ? randomInt(1, 2) : 0;
      if (isCorrect) correctAnswers++;
      remaining += bonus;
      updateStats();
      for (const answer of answers.children) {
        answer.disabled = true;
        if (answer.textContent === correct) answer.classList.add("correct");
      }
      if (!isCorrect) button.classList.add("incorrect");
      feedback.textContent = (isCorrect ? "Correct! +" + bonus + (bonus === 1 ? " ball. " : " balls. ") : "Correct answer: " + correct + " ") + explanation;
      feedback.hidden = continueButton.hidden = false;
      continueButton.textContent = remaining ? "Back to court" : "See final score";
      feedback.focus();
    });
    answers.append(button);
  }
  quiz.showModal();
}

function endGame() {
  setState("over");
  byId("summary").textContent = points + " points · " + attempts + " shots · " + correctAnswers + " correct quiz answers";
  results.showModal();
}

two.addEventListener("click", () => selectSpot(2));
three.addEventListener("click", () => selectSpot(3));
shoot.addEventListener("click", takeShot);
start.addEventListener("click", () => {
  const selectedSpot = spot;
  reset();
  selectSpot(selectedSpot);
  shoot.focus();
});
continueButton.addEventListener("click", () => {
  quiz.close();
  if (remaining === 0) {
    endGame();
    return;
  }
  resetQuizTimer();
  // Resume at the end of the sweep so the next shot requires timing.
  phase = -Math.PI / 2;
  angle = -.48;
  setState("aim");
  status.textContent = "Back on the court. Line up your next shot.";
  shoot.focus();
});
byId("restart").addEventListener("click", () => {
  results.close();
  reset();
  shoot.focus();
});
for (const dialog of [quiz, results]) {
  dialog.addEventListener("cancel", event => event.preventDefault());
}
document.addEventListener("keydown", event => {
  if (event.code !== "Space" || quiz.open || results.open || event.target === start) return;
  event.preventDefault();
  if (!event.repeat) takeShot();
});

reset(true);
requestAnimationFrame(frame);
