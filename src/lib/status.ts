const STATE_LABELS: Record<string, string> = {
  success: "완료",
  completed: "완료",
  failed: "실패",
  running: "진행 중",
  queued: "대기 중",
};

export function stateLabel(state: string | undefined, fallback: string): string {
  return STATE_LABELS[state || ""] || fallback;
}
