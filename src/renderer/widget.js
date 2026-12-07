const ball = document.getElementById('ball');
const ballNum = document.getElementById('ballNum');
const ringFill = document.getElementById('ringFill');
const overdueDot = document.getElementById('overdueDot');

const CIRC = 194.8; // 2πr, r=31

// ---------- 摘要渲染 ----------
function renderSummary(s) {
  if (!s) return;
  if (s.total > 0 && s.remaining === 0) {
    ball.classList.add('all-done');
    ballNum.textContent = '✓';
  } else {
    ball.classList.remove('all-done');
    ballNum.textContent = s.remaining;
  }
  const ratio = s.total ? s.done / s.total : 0;
  document.getElementById('ballLabel').textContent = s.total && s.remaining === 0 ? '完成' : '待办';
  ball.title = `${s.remaining} 件待办${s.overdue ? `，${s.overdue} 件已逾期` : ''}。点击打开，按住拖动`;
  ringFill.style.strokeDashoffset = String(CIRC * (1 - ratio));
  overdueDot.classList.toggle('hidden', s.overdue === 0);
}

window.todoAPI.onSummary(renderSummary);

// ---------- 拖动 vs 点击（位移阈值判定） ----------
let downPos = null;
let moved = false;

ball.addEventListener('mousedown', (e) => {
  if (e.button !== 0) return;
  downPos = { x: e.screenX, y: e.screenY };
  moved = false;
  window.todoAPI.dragStart();
});

window.addEventListener('mousemove', (e) => {
  if (!downPos) return;
  if (Math.abs(e.screenX - downPos.x) > 4 || Math.abs(e.screenY - downPos.y) > 4) {
    moved = true;
  }
});

window.addEventListener('mouseup', () => {
  if (!downPos) return;
  window.todoAPI.dragEnd();
  if (!moved) window.todoAPI.togglePanel(); // 未拖动 → 视为点击
  downPos = null;
});
