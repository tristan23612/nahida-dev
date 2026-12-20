<script lang="ts">
  import { onMount } from "svelte";
  import { formatDateTime } from "./datetime";

  let { value }: { value: string | number | Date } = $props();
  const iso = $derived(new Date(value).toISOString());
  // 서버가 그리는 기본 텍스트. 브라우저에서 요소가 업그레이드되면 사용자 시간대로 바뀐다.
  const fallback = $derived(formatDateTime(value));

  onMount(() => {
    void import("@github/relative-time-element");
  });
</script>

<relative-time
  datetime={iso}
  format="datetime"
  lang="ko-KR"
  year="numeric"
  month="numeric"
  day="numeric"
  hour="numeric"
  minute="numeric"
  second="numeric">{fallback}</relative-time
>
