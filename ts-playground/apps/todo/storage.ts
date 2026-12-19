// Todoとメモで共通の保存・読み込み処理
export function save<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

// 保存済みの値は、呼び出し元で実際の型を確認する。
export function load(key: string): unknown {
  const item = localStorage.getItem(key);
  return item === null ? undefined : JSON.parse(item);
}
