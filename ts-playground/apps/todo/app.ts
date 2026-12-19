import { save, load } from "./storage.ts";

interface Memo {
  id: number;
  text: string;
}

interface Todo {
  id: number;
  text: string;
  completed: boolean;
  createdAt: string;
}

type Filter = "all" | "active" | "completed";
type StorageKey = "todos" | "memos";

const FILTERS: Filter[] = ["all", "active", "completed"];
const MAX_TODO_LENGTH = 100;

let todos: Todo[] = [];
let memos: Memo[] = [];
let currentFilter: Filter = "all";
const blockedKeys = new Set<StorageKey>();

// DOMの取得
function getElement<T extends HTMLElement>(
  id: string,
  type: new () => T,
): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) {
    throw new Error(`DOM要素が見つかりません: #${id}`);
  }
  return element;
}

const todoForm = getElement("todoForm", HTMLFormElement);
const todoInput = getElement("todoInput", HTMLInputElement);
const todoList = getElement("todoList", HTMLUListElement);
const remaining = getElement("remaining", HTMLParagraphElement);
const todoCount = getElement("todoCount", HTMLSpanElement);
const progress = getElement("todoProgress", HTMLProgressElement);
const progressLabel = getElement("progressLabel", HTMLSpanElement);
const clearCompletedBtn = getElement("clearCompletedBtn", HTMLButtonElement);
const memoForm = getElement("memoForm", HTMLFormElement);
const memoInput = getElement("memoInput", HTMLTextAreaElement);
const memoList = getElement("memoList", HTMLUListElement);
const memoCount = getElement("memoCount", HTMLSpanElement);

const messages: Record<StorageKey, HTMLParagraphElement> = {
  todos: getElement("todoMessage", HTMLParagraphElement),
  memos: getElement("memoMessage", HTMLParagraphElement),
};

const filterButtons: Record<Filter, HTMLButtonElement> = {
  all: getElement("filterAll", HTMLButtonElement),
  active: getElement("filterActive", HTMLButtonElement),
  completed: getElement("filterCompleted", HTMLButtonElement),
};

// Todoとメモの共通処理
function showMessage(key: StorageKey, text: string, isError = false): void {
  const message = messages[key];
  message.textContent = text;
  message.hidden = text === "";
  message.classList.toggle("error", isError);
}

function getNextId(items: { id: number }[]): number {
  const id = items.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  if (!Number.isSafeInteger(id)) throw new Error("IDを作成できません");
  return id;
}

function saveItems<T>(key: StorageKey, items: T[]): boolean {
  if (blockedKeys.has(key)) {
    showMessage(key, "既存データを保護するため、変更できません。", true);
    return false;
  }

  try {
    save(key, items);
    showMessage(key, "");
    return true;
  } catch {
    showMessage(key, "保存できませんでした。もう一度お試しください。", true);
    return false;
  }
}

function createEmptyMessage(text: string): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "empty-message";
  item.textContent = text;
  return item;
}

function createButton(text: string, className: string, id: number): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.className = className;
  button.dataset.id = String(id);
  return button;
}

// Todoの処理
function updateTodos(updated: Todo[]): boolean {
  if (!saveItems("todos", updated)) {
    renderTodos();
    return false;
  }
  todos = updated;
  renderTodos();
  return true;
}

function addTodo(text: string, source: StorageKey = "todos"): boolean {
  const value = text.trim();

  if (!value) {
    showMessage(source, "Todoを入力してください。", true);
    return false;
  }

  if (value.length > MAX_TODO_LENGTH) {
    showMessage(source, `Todoは${MAX_TODO_LENGTH}文字以内で入力してください。`, true);
    return false;
  }

  if (todos.some((todo) => todo.text.toLowerCase() === value.toLowerCase())) {
    showMessage(source, "同じTodoがすでに存在します。", true);
    return false;
  }

  let id: number;
  try {
    id = getNextId(todos);
  } catch {
    showMessage(source, "TodoのIDを作成できませんでした。", true);
    return false;
  }

  const newTodo: Todo = {
    id,
    text: value,
    completed: false,
    createdAt: new Date().toISOString(),
  };

  if (!updateTodos([...todos, newTodo])) {
    if (source === "memos") {
      showMessage("memos", "Todoに追加できませんでした。Todoの保存状態を確認してください。", true);
    }
    return false;
  }

  // 完了済みフィルターを開いていても、追加したTodoが見えるようにする。
  if (currentFilter === "completed") {
    currentFilter = "all";
    renderTodos();
  }
  return true;
}

function toggleTodo(id: number): void {
  updateTodos(todos.map((todo) =>
    todo.id === id ? { ...todo, completed: !todo.completed } : todo,
  ));

  todoList.querySelector<HTMLInputElement>(`input[data-id="${id}"]`)?.focus();
}

function deleteTodo(id: number): void {
  const todo = todos.find((item) => item.id === id);
  if (!todo || !confirm(`「${todo.text}」を削除しますか？`)) return;

  updateTodos(todos.filter((item) => item.id !== id));
}

function clearCompleted(): void {
  const active = todos.filter((todo) => !todo.completed);
  const count = todos.length - active.length;

  if (count && confirm(`${count}件の完了済みTodoを削除しますか？`)) {
    updateTodos(active);
  }
}

function getFilteredTodos(): Todo[] {
  switch (currentFilter) {
    case "active": return todos.filter((todo) => !todo.completed);
    case "completed": return todos.filter((todo) => todo.completed);
    case "all": return todos;
  }
}

function createTodoItem(todo: Todo): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "todo-item";
  item.classList.toggle("completed", todo.completed);

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = todo.completed;
  checkbox.dataset.id = String(todo.id);
  checkbox.setAttribute("aria-label", `${todo.text}の完了状態`);

  const text = document.createElement("span");
  text.className = "todo-text";
  text.textContent = todo.text;

  const deleteButton = createButton("削除", "delete-button", todo.id);
  deleteButton.setAttribute("aria-label", `${todo.text}を削除`);

  item.append(checkbox, text, deleteButton);
  return item;
}

function renderTodos(): void {
  const filtered = getFilteredTodos();
  const emptyMessages: Record<Filter, string> = {
    all: "Todoがありません",
    active: "未完了のTodoはありません",
    completed: "完了済みのTodoはありません",
  };

  todoList.replaceChildren(
    ...(filtered.length
      ? filtered.map(createTodoItem)
      : [createEmptyMessage(emptyMessages[currentFilter])]),
  );

  const completed = todos.filter((todo) => todo.completed).length;
  remaining.textContent = `残り ${todos.length - completed}件`;
  todoCount.textContent = `${todos.length}件`;
  progressLabel.textContent = `${completed} / ${todos.length}件`;
  progress.value = todos.length ? completed / todos.length * 100 : 0;
  clearCompletedBtn.disabled = completed === 0;

  FILTERS.forEach((filter) => {
    const active = filter === currentFilter;
    filterButtons[filter].classList.toggle("active", active);
    filterButtons[filter].setAttribute("aria-pressed", String(active));
  });
}

// メモの処理
function updateMemos(updated: Memo[]): boolean {
  if (!saveItems("memos", updated)) return false;

  memos = updated;
  renderMemos();
  return true;
}

function addMemo(): void {
  const text = memoInput.value.trim();
  if (!text) {
    showMessage("memos", "メモを入力してください。", true);
    return;
  }

  let id: number;
  try {
    id = getNextId(memos);
  } catch {
    showMessage("memos", "メモのIDを作成できませんでした。", true);
    return;
  }

  if (updateMemos([...memos, { id, text }])) {
    memoInput.value = "";
    memoInput.focus();
  }
}

function deleteMemo(id: number): void {
  const memo = memos.find((item) => item.id === id);
  if (!memo || !confirm("このメモを削除しますか？")) return;

  updateMemos(memos.filter((item) => item.id !== id));
}

// メモを残したまま、内容をTodoとして追加する。
function memoToTodo(id: number): void {
  const memo = memos.find((item) => item.id === id);
  if (memo && addTodo(memo.text, "memos")) {
    showMessage("memos", "Todoに追加しました。");
  }
}

function createMemoItem(memo: Memo): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "memo-item";

  const text = document.createElement("p");
  text.className = "memo-text";
  text.textContent = memo.text;

  const actions = document.createElement("div");
  actions.className = "memo-actions";
  const todoButton = createButton("＋ Todoに追加", "convert-button", memo.id);
  const deleteButton = createButton("削除", "delete-button", memo.id);

  todoButton.setAttribute("aria-label", `${memo.text}をTodoに追加`);
  deleteButton.setAttribute("aria-label", `${memo.text}を削除`);
  actions.append(todoButton, deleteButton);
  item.append(text, actions);
  return item;
}

function renderMemos(): void {
  memoList.replaceChildren(
    ...(memos.length
      ? memos.map(createMemoItem)
      : [createEmptyMessage("メモがありません")]),
  );
  memoCount.textContent = `${memos.length}件`;
}

// イベントの登録
function bindEvents(): void {
  todoForm.addEventListener("submit", (event) => {
    event.preventDefault();

    if (addTodo(todoInput.value)) {
      todoInput.value = "";
      todoInput.focus();
    }
  });

  memoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    addMemo();
  });

  todoList.addEventListener("change", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      toggleTodo(Number(target.dataset.id));
    }
  });

  todoList.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof HTMLButtonElement && target.classList.contains("delete-button")) {
      deleteTodo(Number(target.dataset.id));
    }
  });

  memoList.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;

    const id = Number(target.dataset.id);
    if (target.classList.contains("delete-button")) deleteMemo(id);
    if (target.classList.contains("convert-button")) memoToTodo(id);
  });

  FILTERS.forEach((filter) => {
    filterButtons[filter].addEventListener("click", () => {
      currentFilter = filter;
      renderTodos();
    });
  });

  clearCompletedBtn.addEventListener("click", clearCompleted);
}

// 以前のアプリと同じ保存データ形式を利用する。
function isMemo(value: unknown): value is Memo {
  if (typeof value !== "object" || value === null) return false;

  const memo = value as Partial<Memo>;
  return typeof memo.id === "number" && Number.isSafeInteger(memo.id) &&
    memo.id > 0 && typeof memo.text === "string";
}

function isTodo(value: unknown): value is Todo {
  if (!isMemo(value)) return false;

  const todo = value as Partial<Todo>;
  return typeof todo.completed === "boolean" && typeof todo.createdAt === "string";
}

function loadItems<T extends { id: number }>(
  key: StorageKey,
  isItem: (value: unknown) => value is T,
): T[] {
  try {
    const saved = load(key);
    if (saved === undefined) return [];

    if (!Array.isArray(saved) || !saved.every(isItem)) {
      throw new Error("保存データの形式が不正です");
    }

    if (new Set(saved.map((item) => item.id)).size !== saved.length) {
      throw new Error("IDが重複しています");
    }
    return saved;
  } catch {
    blockedKeys.add(key);
    showMessage(key, "保存データを読み込めませんでした。上書きを防止しています。", true);
    return [];
  }
}

function init(): void {
  todos = loadItems("todos", isTodo);
  memos = loadItems("memos", isMemo);
  bindEvents();
  renderTodos();
  renderMemos();
}

init();
