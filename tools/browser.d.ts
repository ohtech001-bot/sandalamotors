// Optional capabilities checked at runtime on supported browsers.
interface Navigator {
  readonly deviceMemory?: number
}
interface Window {
  readonly DeviceOrientationEvent: typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<PermissionState>
  }
}
