/**
 * 날짜·시간을 한국 시간으로 표시한다.
 * 시간대를 지정하지 않으면 서버(UTC)에서 렌더링한 값과 브라우저(사용자 시간대)에서 다시 계산한 값이
 * 달라, 새로고침할 때 숫자가 잠깐 다르게 보였다가 바뀐다.
 */
export function formatDateTime(value: string | number | Date): string {
  return new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
}
