<script lang="ts" generics="T extends SelectOption">
  import type { SelectOption } from "./select";

  let {
    options,
    value = $bindable(""),
    id,
    name,
    ariaLabel,
    menuLabel,
    display,
    onselect,
  }: {
    options: T[];
    value?: string;
    /** 토글 버튼의 id. `<label for>`와 포커스 이동에 쓰인다. */
    id: string;
    /** 지정하면 선택값을 담은 hidden input을 함께 보내 폼에서 쓸 수 있다. */
    name?: string;
    ariaLabel?: string;
    menuLabel?: string;
    /** 버튼에 보일 글자. 없으면 선택된 항목의 라벨. */
    display?: string;
    onselect?: (option: T) => void;
  } = $props();

  let open = $state(false);
  let active = $state(0);
  let root = $state<HTMLDivElement>();

  const current = $derived(options.find((option) => option.value === value));
  const text = $derived(display ?? current?.label ?? options[0]?.label ?? "");

  function choose(option: T) {
    if (option.disabled) return;
    if (option.value !== undefined) value = option.value;
    onselect?.(option);
    open = false;
  }

  function focusOption(index: number) {
    requestAnimationFrame(() =>
      document.getElementById(`${id}-option-${index}`)?.focus(),
    );
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (open) {
        open = false;
        document.getElementById(id)?.focus();
      }
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const count = options.length;
    let next = open ? active : step === 1 ? -1 : count;
    // 비활성 항목은 건너뛴다.
    for (let i = 0; i < count; i++) {
      next = (next + step + count) % count;
      if (!options[next].disabled) break;
    }
    open = true;
    active = next;
    focusOption(next);
  }

  function closeOnOutside(event: MouseEvent) {
    if (
      open &&
      root &&
      event.target instanceof Node &&
      !root.contains(event.target)
    )
      open = false;
  }
</script>

<svelte:window onclick={closeOnOutside} />

<div class="select" bind:this={root}>
  {#if name}<input type="hidden" {name} {value} />{/if}
  <button
    {id}
    class="select-toggle"
    type="button"
    aria-label={ariaLabel}
    aria-haspopup="listbox"
    aria-expanded={open}
    onclick={() => {
      open = !open;
      active = Math.max(0, options.indexOf(current as T));
    }}
    onkeydown={handleKeydown}
  >
    <span>{text}</span><svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      aria-hidden="true"
    >
      <path d="m7 10 5 5 5-5" />
    </svg>
  </button>
  {#if open}
    <div
      class="select-menu"
      role="listbox"
      tabindex="-1"
      aria-label={menuLabel ?? ariaLabel}
      onkeydown={handleKeydown}
    >
      {#each options as option, i (i)}
        {@const selected = option.value !== undefined && option.value === value}
        <button
          id={`${id}-option-${i}`}
          class="select-option"
          class:focused={i === active}
          type="button"
          role="option"
          aria-selected={selected}
          aria-disabled={option.disabled || undefined}
          disabled={option.disabled}
          onclick={() => choose(option)}
        >
          <span>{option.label}</span>
          {#if selected}<svg
              class="select-check"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .select {
    position: relative;
    width: 100%;
  }
  .select-toggle {
    display: flex;
    width: 100%;
    min-height: var(--control-height);
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    border: 1px solid var(--border);
    border-radius: var(--radius-control);
    background: var(--canvas);
    color: var(--text);
    font-size: var(--font-size-base);
    font-weight: 400;
    text-align: left;
  }
  .select-toggle:hover {
    background: var(--surface-hover);
  }
  .select-toggle span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .select-toggle svg {
    flex: 0 0 auto;
    color: var(--text-muted);
  }
  .select-menu {
    position: absolute;
    z-index: 30;
    top: calc(100% + 5px);
    left: 0;
    display: grid;
    /* 버튼보다 좁아지지 않고, 라벨이 길면 버튼 밖으로 넓어진다. */
    width: max-content;
    min-width: 100%;
    max-width: min(280px, calc(100vw - 28px));
    max-height: min(320px, 60vh);
    gap: 2px;
    overflow-x: hidden;
    overflow-y: auto;
    padding: 5px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
    box-shadow: var(--shadow);
    transform-origin: top left;
    animation: select-menu-in 140ms ease-out both;
  }
  .select-option {
    display: flex;
    min-width: 0;
    min-height: 35px;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 7px 8px;
    border: 0;
    border-radius: 5px;
    background: transparent;
    color: var(--text);
    font-weight: 450;
    text-align: left;
  }
  .select-option span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .select-option:hover,
  .select-option.focused {
    background: var(--surface-hover);
  }
  .select-option[aria-selected="true"] {
    font-weight: 650;
  }
  .select-option[aria-disabled="true"] {
    color: var(--text-muted);
    opacity: 0.5;
  }
  .select-check {
    flex: 0 0 auto;
    color: var(--accent);
  }
  @keyframes select-menu-in {
    from {
      opacity: 0;
      transform: translateY(-4px) scale(0.985);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }
</style>
