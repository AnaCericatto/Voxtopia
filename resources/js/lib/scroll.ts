export function keepSelectedInView(box: HTMLElement | null): void {
    const item = box?.querySelector<HTMLElement>('[aria-pressed="true"]');

    if (!box || !item) {
        return;
    }

    if (item.offsetTop < box.scrollTop) {
        box.scrollTop = item.offsetTop;
    } else if (
        item.offsetTop + item.offsetHeight >
        box.scrollTop + box.clientHeight
    ) {
        box.scrollTop = item.offsetTop + item.offsetHeight - box.clientHeight;
    }
}
