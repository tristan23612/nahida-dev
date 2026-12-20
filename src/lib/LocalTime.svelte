<script lang="ts">
  import { formatDateTime } from "./datetime";

  let { value }: { value: string | number | Date } = $props();
  const iso = $derived(new Date(value).toISOString());
  // 브라우저에서 사용자 시간대로 계산한 값. 서버 렌더링과 첫 렌더링에서는 null이라 서울 시간을 쓴다.
  let local = $state<string | null>(null);

  $effect(() => {
    local = new Date(value).toLocaleString("ko-KR");
  });
</script>

<time datetime={iso}>{local ?? formatDateTime(value)}</time>
