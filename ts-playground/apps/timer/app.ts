// HTML要素の取得
const displayEl = document.getElementById("display") as HTMLDivElement;
const startBtn = document.getElementById("startBtn") as HTMLButtonElement;
const stopBtn = document.getElementById("stopBtn") as HTMLButtonElement;
const resetBtn = document.getElementById("resetBtn") as HTMLButtonElement;
const stopwatchModeBtn = document.getElementById("stopwatchMode") as HTMLButtonElement;
const timerModeBtn = (
  document.getElementById("timerMode") ?? document.getElementById("timeMode")
) as HTMLButtonElement;
const minutesInput = (
  document.getElementById("minutes") ?? document.getElementById("minuts")
) as HTMLInputElement;
const secondsInput = document.getElementById("seconds") as HTMLInputElement;
const setTimerBtn = (
  document.getElementById("setTimerBtn") ?? document.getElementById("setTimeBtn")
) as HTMLButtonElement;
const lapBtn = document.getElementById("lapBtn") as HTMLButtonElement;
const lapList = (
  document.getElementById("lapList") ?? document.getElementById("laplist")
) as HTMLUListElement;
const timerSettings = document.getElementById("timerSettings") as HTMLElement;
const lapsSection = document.getElementById("laps") ?? lapList.closest<HTMLElement>(".laps");

type Mode = "stopwatch" | "timer";

interface Lap {
  id: number;
  time: number;    // スタートからの経過時間
  lapTime: number; // 前のラップからの差分
}

// 状態の管理
let isRunning = false;
let elapsedTime = 0;
let intervalId: number | null = null;
let timerDuration = 0;
let remainingTime = 0;
let mode: Mode = "stopwatch";

let laps: Lap[] = [];
let lapCounter = 1;

// スタート
function start(): void {
  if (isRunning) return;

  // 0秒のカウントダウンは開始しない
  if (mode === "timer" && remainingTime <= 0) return;

  isRunning = true;

  intervalId = window.setInterval(() => {
    if (mode === "stopwatch") {
      elapsedTime++;
    } else {
      remainingTime--;

      if (remainingTime <= 0) {
        remainingTime = 0;
        stop();
        updateDisplay();
        playAlarm();
        return;
      }
    }

    updateDisplay();
  }, 1000);

  updateButtons();
}

// ストップ
function stop(): void {
  if (!isRunning) return;

  isRunning = false;

  if (intervalId !== null) {
    window.clearInterval(intervalId);
    intervalId = null;
  }

  updateButtons();
}

// リセット
function reset(): void {
  stop();

  if (mode === "stopwatch") {
    elapsedTime = 0;
    laps = [];
    lapCounter = 1;

    saveLaps();
    renderLaps();
  } else {
    remainingTime = timerDuration;
  }

  updateDisplay();
  updateButtons();
}

function playAlarm(): void {
  alert("時間です⏰");
}

// 表示する時間をモードによって切り替える
function updateDisplay(): void {
  const time = mode === "stopwatch" ? elapsedTime : remainingTime;

  displayEl.textContent = formatTime(time);

  displayEl.classList.toggle(
    "warning",
    mode === "timer" && remainingTime > 0 && remainingTime <= 10,
  );
}

// ボタンの有効・無効を制御
function updateButtons(): void {
  startBtn.disabled = isRunning || (mode === "timer" && remainingTime <= 0);
  stopBtn.disabled = !isRunning;
  setTimerBtn.disabled = isRunning;
  lapBtn.disabled = !isRunning || mode !== "stopwatch";

  const isResettable = mode === "stopwatch"
    ? elapsedTime > 0 || laps.length > 0
    : timerDuration > 0 && remainingTime !== timerDuration;

  resetBtn.disabled = isRunning || !isResettable;
}

/**
 * 秒数を HH:MM:SS 形式に変換
 */
function formatTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  return [hours, minutes, secs]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}

// タイマーの時間設定
function setTimer(): void {
  if (isRunning) return;

  const minutes = Number(minutesInput.value);
  const seconds = Number(secondsInput.value);

  if (
    minutesInput.value.trim() === "" ||
    secondsInput.value.trim() === "" ||
    !Number.isSafeInteger(minutes) ||
    !Number.isSafeInteger(seconds)
  ) {
    alert("整数で入力してください");
    return;
  }

  if (minutes < 0 || seconds < 0) {
    alert("正の数または0を入力してください");
    return;
  }

  const duration = minutes * 60 + seconds;

  if (duration <= 0 || !Number.isSafeInteger(duration)) {
    alert("有効な、0より大きい時間を設定してください");
    return;
  }

  timerDuration = duration;
  remainingTime = duration;

  updateDisplay();
  updateButtons();
}

// モード切り替え
function switchMode(newMode: Mode): void {
  if (isRunning) {
    alert("停止してからモードを切り替えてください");
    return;
  }

  // モードを切り替えるだけでは、記録済みのラップを消さない
  mode = newMode;
  updateUI();
}

function updateUI(): void {
  const isStopwatch = mode === "stopwatch";

  timerSettings.style.display = isStopwatch ? "none" : "block";

  if (lapsSection) {
    lapsSection.style.display = isStopwatch ? "block" : "none";
  } else {
    // ラップ用の親要素がない場合も表示を切り替える
    lapBtn.hidden = !isStopwatch;
    lapList.hidden = !isStopwatch;
  }

  stopwatchModeBtn.classList.toggle("active", isStopwatch);
  timerModeBtn.classList.toggle("active", !isStopwatch);

  updateDisplay();
  updateButtons();
}

// 第21週：ラップタイムの記録
function recordLap(): void {
  if (!isRunning || mode !== "stopwatch") return;

  const previousLap = laps[laps.length - 1];
  const lapTime = elapsedTime - (previousLap?.time ?? 0);

  const lap: Lap = {
    id: lapCounter++,
    time: elapsedTime,
    lapTime,
  };

  laps.push(lap);

  saveLaps();
  renderLaps();
}

// 第21週：ラップタイムの描画
function renderLaps(): void {
  lapList.replaceChildren();

  if (laps.length === 0) {
    const li = document.createElement("li");
    li.textContent = "ラップタイムなし";
    li.className = "empty";

    lapList.appendChild(li);
    return;
  }

  laps.forEach((lap) => {
    const li = document.createElement("li");

    const lapId = document.createElement("span");
    lapId.className = "lap-id";
    lapId.textContent = `Lap ${lap.id}`;

    const lapTime = document.createElement("span");
    lapTime.className = "lap-time";
    lapTime.textContent = formatTime(lap.lapTime);

    const totalTime = document.createElement("span");
    totalTime.className = "total-time";
    totalTime.textContent = `(合計: ${formatTime(lap.time)})`;

    li.append(lapId, lapTime, totalTime);
    lapList.appendChild(li);
  });
}

// 第21週：ラップタイムの保存
function saveLaps(): void {
  try {
    localStorage.setItem("laps", JSON.stringify(laps));
  } catch (error) {
    console.warn("ラップタイムを保存できませんでした", error);
  }
}

// 保存されたデータの型を確認
function isLap(value: unknown): value is Lap {
  if (typeof value !== "object" || value === null) return false;

  const lap = value as Partial<Lap>;

  return typeof lap.id === "number" && Number.isSafeInteger(lap.id) &&
    lap.id > 0 &&
    typeof lap.time === "number" && Number.isSafeInteger(lap.time) &&
    lap.time >= 0 &&
    typeof lap.lapTime === "number" && Number.isSafeInteger(lap.lapTime) &&
    lap.lapTime >= 0 && lap.lapTime <= lap.time;
}

// 第21週：保存済みのラップタイムを復元
function loadLaps(): void {
  try {
    const saved = localStorage.getItem("laps");

    if (saved !== null) {
      const data: unknown = JSON.parse(saved);

      if (!Array.isArray(data) || !data.every(isLap)) {
        throw new Error("保存データの形式が不正です");
      }

      laps = data;

      lapCounter = laps.reduce((max, lap) => Math.max(max, lap.id), 0) + 1;

      // 最後のラップの経過時間まで復元
      // 0秒から再開して負のラップタイムが生じるのを防ぐ
      elapsedTime = laps[laps.length - 1]?.time ?? 0;
    }
  } catch (error) {
    console.warn("ラップタイムを読み込めませんでした", error);
  }

  renderLaps();
}

// イベントリスナーの登録
startBtn.addEventListener("click", start);
stopBtn.addEventListener("click", stop);
resetBtn.addEventListener("click", reset);
stopwatchModeBtn.addEventListener("click", () => switchMode("stopwatch"));
timerModeBtn.addEventListener("click", () => switchMode("timer"));
setTimerBtn.addEventListener("click", setTimer);
lapBtn.addEventListener("click", recordLap);

// 保存データを読み込んでから画面の状態を更新
loadLaps();
updateUI();

// 他のアプリのグローバル変数と衝突しないよう、モジュールとして扱う
export { };
