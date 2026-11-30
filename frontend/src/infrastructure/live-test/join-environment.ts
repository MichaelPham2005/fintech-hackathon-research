export function supportsLiveJoin(): boolean {
  return (
    window.isSecureContext !== false &&
    typeof crypto.randomUUID === 'function' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  );
}
