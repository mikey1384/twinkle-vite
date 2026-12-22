// A buttonRef that puts the keyboard on the button when it appears. Kept at
// module level so a re-render doesn't take focus back.
export default function focusOnMount(button: HTMLButtonElement | null) {
  button?.focus();
}
