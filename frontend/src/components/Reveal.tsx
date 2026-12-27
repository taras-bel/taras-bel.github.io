import { createSignal, onCleanup, onMount, type ParentComponent } from "solid-js";

export const Reveal: ParentComponent<{ class?: string }> = (props) => {
  let el: HTMLDivElement | undefined;
  const [visible, setVisible] = createSignal(false);

  onMount(() => {
    if (typeof IntersectionObserver === "undefined" || !el) {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    io.observe(el);
    onCleanup(() => io.disconnect());
  });

  return (
    <div ref={el} class={`reveal ${visible() ? "in" : ""} ${props.class ?? ""}`}>
      {props.children}
    </div>
  );
};
